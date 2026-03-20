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

    // --- Optimized: Pre-fetch data to avoid N+1 queries ---
    const scrapedUrls = scrapedArticles.map((a) => a.url)

    // Pre-fetch all articles with matching URLs
    const existingArticlesByUrl = await db.securityArticle.findMany({
      where: { url: { in: scrapedUrls } },
      select: { url: true },
    })
    const existingUrlsSet = new Set(existingArticlesByUrl.map((a) => a.url))

    // Pre-fetch a single window of recent articles for similarity checks
    // We only need the title and summary for the `isDuplicateArticle` check
    const recentArticles = await db.securityArticle.findMany({
      take: 20, // slightly larger window for safety
      orderBy: { publishedAt: 'desc' },
      select: { title: true, summary: true },
    })

    // Prepare a dynamic cache for recent articles, so items added in this batch are checked against subsequent items
    const dynamicRecentArticles = [...recentArticles]

    // Pre-filter duplicates and analyze content to collect relevant CVEs in one pass
    const processedArticles = []
    const relevantCveIds = new Set<string>()

    for (const scraped of scrapedArticles) {
      if (existingUrlsSet.has(scraped.url)) {
        console.log(`Article already exists: ${scraped.title}`)
        continue
      }

      const isDuplicate = dynamicRecentArticles.some((existing) =>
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

      const analysis = analyzeArticleContent(scraped.title, scraped.summary, scraped.content)
      analysis.cves.forEach(cve => relevantCveIds.add(cve.cveId))

      processedArticles.push({ scraped, analysis })

      // Update memory caches to prevent duplicates in the same batch
      existingUrlsSet.add(scraped.url)
      dynamicRecentArticles.unshift({ title: scraped.title, summary: scraped.summary })

      // Keep dynamic list bounded
      if (dynamicRecentArticles.length > 20) dynamicRecentArticles.pop()
    }

    // Pre-fetch only the relevant existing CVEs
    const existingCves = await db.cve.findMany({
      where: { cveId: { in: Array.from(relevantCveIds) } },
      select: { cveId: true },
    })
    const existingCveSet = new Set(existingCves.map((c) => c.cveId))

    // --------------------------------------------------------

    // Process each valid scraped article using the pre-fetched data
    for (const { scraped, analysis } of processedArticles) {
      try {
        // Generate content hash
        const contentHash = generateContentHash(`${scraped.title} ${scraped.summary || ''}`)

        // Create article and its related CVEs in a single transaction-like nested query
        // We'll use connectOrCreate to handle creation and linking simultaneously and elegantly.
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
              connectOrCreate: analysis.cves.map((cve) => ({
                where: { cveId: cve.cveId },
                create: {
                  cveId: cve.cveId,
                  cvssScore: cve.cvssScore,
                  severity: cve.severity,
                },
              })),
            },
          },
          include: { cves: true },
        })

        console.log(`Created article: ${article.title}`)

        // Update CVE cache
        for (const cve of article.cves) {
          if (!existingCveSet.has(cve.cveId)) {
            existingCveSet.add(cve.cveId)
            newCvesCount++
            console.log(`Created CVE: ${cve.cveId}`)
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
