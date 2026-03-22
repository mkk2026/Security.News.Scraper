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

    // Pre-fetch existing data to prevent N+1 queries
    const scrapedUrls = scrapedArticles.map(a => a.url)
    const existingArticles = await db.securityArticle.findMany({
      where: { url: { in: scrapedUrls } },
      select: { url: true }
    })
    const existingUrlSet = new Set(existingArticles.map(a => a.url))

    const potentialDuplicates = await db.securityArticle.findMany({
      take: 50,
      orderBy: { publishedAt: 'desc' },
      select: { title: true, summary: true }
    })

    // Pre-fetch all CVEs that might be mentioned
    // First, analyze all articles to find which CVEs we need
    const allAnalyses = scrapedArticles.map(scraped => ({
      scraped,
      analysis: analyzeArticleContent(scraped.title, scraped.summary, scraped.content)
    }))

    const allCveIds = [...new Set(allAnalyses.flatMap(a => a.analysis.cves.map(c => c.cveId)))]
    const existingCves = await db.cve.findMany({
      where: { cveId: { in: allCveIds } },
      select: { cveId: true }
    })
    const existingCvesSet = new Set(existingCves.map(c => c.cveId))

    // Process each scraped article
    for (const { scraped, analysis } of allAnalyses) {
      try {
        // Check for duplicates by URL
        if (existingUrlSet.has(scraped.url)) {
          console.log(`Article already exists: ${scraped.title}`)
          continue
        }

        // Check for content duplicates (similar articles from different sources)
        const isDuplicate = potentialDuplicates.some(existing =>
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

        // Create article with its CVEs in a single query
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
            cves: {
              connectOrCreate: analysis.cves.map(cve => {
                const isNew = !existingCvesSet.has(cve.cveId)
                if (isNew) {
                  newCvesCount++
                  existingCvesSet.add(cve.cveId)
                  console.log(`Created CVE: ${cve.cveId}`)
                }
                return {
                  where: { cveId: cve.cveId },
                  create: {
                    cveId: cve.cveId,
                    cvssScore: cve.cvssScore,
                    severity: cve.severity,
                  }
                }
              })
            }
          },
        })

        console.log(`Created article: ${article.title}`)

        // Update caches for next iterations in the same batch
        existingUrlSet.add(scraped.url)
        potentialDuplicates.unshift({ title: scraped.title, summary: scraped.summary || null })
        if (potentialDuplicates.length > 50) potentialDuplicates.pop()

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
