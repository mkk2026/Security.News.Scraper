import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { db } from '@/lib/db'
import { scrapeAllSources } from '@/lib/scrapers/web-scraper'
import { analyzeArticleContent, generateContentHash, isDuplicateArticle } from '@/lib/scrapers/cve-extractor'
import { validateApiRequest } from '@/lib/auth'

export async function POST(request: NextRequest) {
  if (!validateApiRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    )
  }

  try {
    console.log('Starting scrape request...')

    // Scrape articles from all sources
    const scrapedArticles = await scrapeAllSources()

    if (scrapedArticles.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No articles found',
        newArticles: 0,
        newCves: 0,
      })
    }

    console.log(`Processing ${scrapedArticles.length} scraped articles...`)

    let newArticlesCount = 0
    let newCvesCount = 0

    // Pre-fetch data to avoid N+1 queries
    const scrapedUrls = scrapedArticles.map((a) => a.url)

    // 1. Fetch existing URLs in one query
    const existingArticles = await db.securityArticle.findMany({
      where: { url: { in: scrapedUrls } },
      select: { url: true },
    })
    const existingUrlSet = new Set(existingArticles.map((a) => a.url))

    // 2. Fetch recent articles for duplicate checking once
    const potentialDuplicates = await db.securityArticle.findMany({
      take: 10,
      orderBy: { publishedAt: 'desc' },
      select: { title: true, summary: true } // only select needed fields
    })

    // Create an array we can mutate with new articles during the loop to check for same-batch duplicates
    const currentBatchArticles = [...potentialDuplicates]

    // 3. Pre-analyze content to gather all potential CVEs for one bulk lookup
    const preAnalyses = scrapedArticles.map((scraped) => ({
      scraped,
      analysis: analyzeArticleContent(scraped.title, scraped.summary, scraped.content)
    }))

    const allCveIds = Array.from(new Set(
      preAnalyses.flatMap(({ analysis }) => analysis.cves.map((c) => c.cveId))
    ))

    // Fetch all existing CVEs in one query
    const existingCveRecords = await db.cve.findMany({
      where: { cveId: { in: allCveIds } },
    })

    // Map to keep track of CVE records (both existing and newly created in this batch)
    const cveRecordMap = new Map(existingCveRecords.map((cve) => [cve.cveId, cve]))

    // Process each scraped article
    for (const { scraped, analysis } of preAnalyses) {
      try {
        // Check for duplicates by URL from pre-fetched set
        if (existingUrlSet.has(scraped.url)) {
          console.log(`Article already exists: ${scraped.title}`)
          continue
        }

        // Check for content duplicates (similar articles from different sources) using the evolving batch
        const isDuplicate = currentBatchArticles.some(existing =>
          isDuplicateArticle(
            existing.title,
            existing.summary ?? undefined,
            scraped.title,
            scraped.summary
          )
        )

        if (isDuplicate) {
          console.log(`Duplicate article detected: ${scraped.title}`)
          continue
        }

        // Generate content hash
        const contentHash = generateContentHash(`${scraped.title} ${scraped.summary || ''}`)

        // Create article
        const article = await db.securityArticle.create({
          data: {
            url: scraped.url,
            title: scraped.title,
            summary: scraped.summary,
            content: scraped.content,
            source: scraped.source,
            sourceName: scraped.sourceName,
            publishedAt: scraped.publishedAt,
            severityScore: analysis.severityScore,
            severityLevel: analysis.severityLevel,
            contentHash,
          },
        })

        console.log(`Created article: ${article.title}`)

        // Update in-memory collections so subsequent articles in this batch are aware
        existingUrlSet.add(scraped.url)
        currentBatchArticles.unshift({ title: scraped.title, summary: scraped.summary ?? null })

        // Create or link CVEs
        for (const cve of analysis.cves) {
          try {
            // Check if CVE already exists in our map
            let cveRecord = cveRecordMap.get(cve.cveId)

            if (!cveRecord) {
              // Create new CVE
              cveRecord = await db.cve.create({
                data: {
                  cveId: cve.cveId,
                  cvssScore: cve.cvssScore,
                  severity: cve.severity,
                },
              })
              newCvesCount++
              console.log(`Created CVE: ${cve.cveId}`)

              // Add to map so subsequent articles in this batch use the existing record
              cveRecordMap.set(cve.cveId, cveRecord)
            }

            // Link CVE to article through the relation
            await db.securityArticle.update({
              where: { id: article.id },
              data: {
                cves: {
                  connect: { id: cveRecord.id },
                },
              },
            })
          } catch (cveError) {
            console.error(`Error processing CVE ${cve.cveId}:`, cveError)
          }
        }

        newArticlesCount++
      } catch (articleError) {
        console.error(`Error processing article ${scraped.title}:`, articleError)
      }
    }

    console.log(`Scraping complete. New articles: ${newArticlesCount}, New CVEs: ${newCvesCount}`)

    // Invalidate stats cache if new data was added
    if (newArticlesCount > 0 || newCvesCount > 0) {
      revalidateTag('dashboard-stats')
    }

    return NextResponse.json({
      success: true,
      message: `Successfully scraped and processed articles`,
      newArticles: newArticlesCount,
      newCves: newCvesCount,
      totalProcessed: scrapedArticles.length,
    })
  } catch (error) {
    console.error('Error in scrape API:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to scrape articles',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
