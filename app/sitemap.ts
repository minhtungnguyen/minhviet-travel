import type { MetadataRoute } from 'next'
import { getShowroom } from '@/lib/showroom/showroom-repository'
import { getShowroomCatalog, groupByDestination } from '@/lib/showroom/catalog-repository'
import { SITE_URL } from '@/constants/seo'
import { tours } from '@/lib/site-data'
import { getCatalogService, getMasterDataService } from '@/lib/attraction-ticket/get-attraction-ticket-services'
import { getInsuranceArticles } from '@/lib/insurance/insurance-repository'
import { getSitemapContent } from '@/lib/content/content-public'
import { getDealSitemapEntries } from '@/lib/deals/deals-public'
import { DEALS_BASE_PATH } from '@/lib/deals/deal-config'
import { CONTENT_BASE_PATH, articlePath, categoryPath } from '@/constants/content'

const ATTRACTION_TICKET_WEBSITE_ID = '00000000-0000-4000-8000-000000000003'

/**
 * Only lists routes that are actually implemented and publicly indexable.
 * Nav/footer links to not-yet-built pages (e.g. /services, /destinations,
 * /faq) are intentionally excluded — submitting a 404 to search engines is
 * worse than omitting it. Add each page here as it ships (see
 * PROJECT_AUDIT.md §6 "Module thiếu" for what's still pending).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/tours`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/mice`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/hotels`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/cruises`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/ve-may-bay`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/ve-vui-choi`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/ve-vui-choi/tat-ca`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${SITE_URL}/visa`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/insurance`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/insurance/kien-thuc`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${SITE_URL}/combo`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/insurance`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/insurance/kien-thuc`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${SITE_URL}${CONTENT_BASE_PATH}`, changeFrequency: 'daily', priority: 0.8 },
  ]

  // Existing insurance guides: live (200) since before the Content Hub but
  // were missing here (CONTENT-HUB-AUDIT.md §6.1). URLs unchanged.
  const insuranceArticleRoutes: MetadataRoute.Sitemap = (await getInsuranceArticles())
    .filter((article) => article.isActive)
    .map((article) => ({
      url: `${SITE_URL}/insurance/kien-thuc/${article.slug}`,
      lastModified: article.publishedAt,
      changeFrequency: 'monthly',
      priority: 0.5,
    }))

  // Content Hub: only published articles and categories with enough
  // articles to be indexable. getSitemapContent() never throws (empty when
  // the database is unreachable).
  const [content, deals] = await Promise.all([getSitemapContent(), getDealSitemapEntries()])
  const contentRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}${DEALS_BASE_PATH}`, changeFrequency: 'daily' as const, priority: 0.8 },
    ...deals.map((deal) => ({ url: `${SITE_URL}${deal.path}`, lastModified: deal.lastModified, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...content.categories.map((slug) => ({ url: `${SITE_URL}${categoryPath(slug)}`, changeFrequency: 'daily' as const, priority: 0.6 })),
    ...content.articles.map((article) => ({
      url: `${SITE_URL}${articlePath(article.slug)}`,
      lastModified: article.lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ]

  const tourRoutes: MetadataRoute.Sitemap = tours.map((tour) => ({
    url: `${SITE_URL}/tour/${tour.id}`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  // Combo and Vé vui chơi showrooms: one entry per destination page and
  // per product page, from the same catalog the pages render (seed + CMS).
  const showroomRoutes: MetadataRoute.Sitemap = (
    await Promise.all(
      (['combo', 've-vui-choi'] as const).map(async (kind) => {
        const groups = groupByDestination(await getShowroomCatalog(kind))
        return groups.flatMap(({ destination, products }) => [
          { url: `${SITE_URL}/${kind}/${destination.slug}`, changeFrequency: 'weekly' as const, priority: 0.6 },
          ...products.map((p) => ({ url: `${SITE_URL}/${kind}/${destination.slug}/${p.slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
        ])
      }),
    )
  ).flat()

  // Showroom detail pages (/cruises/<slug>, /hotels/<slug>). getShowroom()
  // never throws: it falls back to the code seed when the DB is unreachable.
  // Appended to tourRoutes so the final return line stays untouched.
  for (const kind of ['CRUISE', 'HOTEL'] as const) {
    const { items } = await getShowroom(kind)
    const basePath = kind === 'CRUISE' ? '/cruises' : '/hotels'
    tourRoutes.push(
      ...items.map((item) => ({
        url: `${SITE_URL}${basePath}/${item.slug}`,
        ...(item.updatedAt ? { lastModified: item.updatedAt } : {}),
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      })),
    )
  }

  // Dynamic — reflects whatever is actually published right now, so this
  // list never drifts out of sync with the CMS the way a hardcoded array
  // would (unlike `tours` above, which is still `lib/site-data`'s static
  // seed — matching that module's own current data source, not a
  // deliberate inconsistency introduced here).
  const attractionTicketRoutes: MetadataRoute.Sitemap = await (async () => {
    try {
      const catalogService = await getCatalogService()
      const masterDataService = await getMasterDataService()
      const catalog = await catalogService.listPublishedCatalog(ATTRACTION_TICKET_WEBSITE_ID)
      const destinationIds = [...new Set(catalog.venues.map((v) => v.destinationId))]
      const destinations = await Promise.all(destinationIds.map((id) => masterDataService.getDestination(id)))
      const slugByDestinationId = new Map(
        destinations.map(({ destination, translations }) => [destination.id, translations.find((t) => t.locale === 'vi')?.slug ?? translations[0]?.slug]),
      )
      const venueDestinationSlugByVenueId = new Map(catalog.venues.map((v) => [v.id, slugByDestinationId.get(v.destinationId)]))

      const destinationRoutes: MetadataRoute.Sitemap = [...slugByDestinationId.values()]
        .filter((slug): slug is string => Boolean(slug))
        .map((slug) => ({ url: `${SITE_URL}/ve-vui-choi/${slug}`, changeFrequency: 'weekly', priority: 0.6 }))

      const productRoutes: MetadataRoute.Sitemap = catalog.products.flatMap((product) => {
        const destinationSlug = venueDestinationSlugByVenueId.get(product.attractionVenueId)
        return destinationSlug ? [{ url: `${SITE_URL}/ve-vui-choi/${destinationSlug}/${product.slug}`, changeFrequency: 'weekly' as const, priority: 0.7 }] : []
      })

      return [...destinationRoutes, ...productRoutes]
    } catch {
      // Sitemap generation must never 500 the whole route if the DB is
      // briefly unreachable — fall back to just the static entries above.
      return []
    }
  })()

  // De-duplicate by URL: the sitemap must never list the same page twice.
  const seen = new Set<string>()
  return [...staticRoutes, ...insuranceArticleRoutes, ...tourRoutes, ...attractionTicketRoutes, ...contentRoutes, ...showroomRoutes].filter((entry) => {
    if (seen.has(entry.url)) return false
    seen.add(entry.url)
    return true
  })
}
