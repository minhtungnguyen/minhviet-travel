import { comboHref } from '@/lib/scheduled-combos/derive'
import { getScheduledCombos } from '@/lib/scheduled-combos/public'
import type { MetadataRoute } from 'next'
import { getShowroom } from '@/lib/showroom/showroom-repository'
import { getGroupTours } from '@/lib/group-tours/repository'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { GROUP_TOUR_PATHS } from '@/lib/group-tours/derive'
import { SAMPLE_PROGRAMS_PATH, sampleProgramPath, visiblePrograms } from '@/lib/custom-tour/sample-programs-content'
import { getShowroomCatalog, groupByDestination } from '@/lib/showroom/catalog-repository'
import { SITE_URL } from '@/constants/seo'
import { programsByLevel, studentProgramPath } from '@/lib/student-tours/student-tours-content'
import { getPolicyPages } from '@/lib/support/get-policy-page'
import { isCareersPageLive } from '@/lib/careers/get-careers-page'
import { getInsuranceArticles } from '@/lib/insurance/insurance-repository'
import { getSitemapContent } from '@/lib/content/content-public'
import { getDealSitemapEntries } from '@/lib/deals/deals-public'
import { DEALS_BASE_PATH } from '@/lib/deals/deal-config'
import { CONTENT_BASE_PATH, articlePath, categoryPath } from '@/constants/content'

/**
 * Only lists routes that are actually implemented and publicly indexable.
 * Nav/footer links to not-yet-built pages (e.g. /services, /destinations) are intentionally excluded — submitting a 404 to search engines is
 * worse than omitting it. Add each page here as it ships (see
 * PROJECT_AUDIT.md §6 "Module thiếu" for what's still pending).
 */
/**
 * Rebuilt at most once an hour even when nobody saves in Admin, so deals
 * that end and posts scheduled for later drop in/out on their own. Admin
 * saves (news, deals, tour ghép, showroom) still refresh it immediately.
 */
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/tours`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/mice`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/hotels`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/cruises`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/ve-may-bay`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/ve-vui-choi`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/visa`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/insurance`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/insurance/kien-thuc`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${SITE_URL}/combo`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/ho-so-nang-luc`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/kham-pha-hai-phong`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/tai-khoan-doanh-nghiep`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/hoi-dap`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/tour-thiet-ke`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/tour-doanh-nghiep`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/tour-hoc-sinh-sinh-vien`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/tour-gia-dinh`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/team-building`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/car-rental`, changeFrequency: 'weekly', priority: 0.8 },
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

  // Showroom + tour ghép detail pages (the old /tour/<id> samples were removed, work order mục I).
  const tourRoutes: MetadataRoute.Sitemap = []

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

  // Combo có lịch và giá (empty before migration 0057).
  tourRoutes.push(
    ...(await getScheduledCombos()).map((combo) => ({ url: `${SITE_URL}${comboHref(combo.slug)}`, changeFrequency: 'daily' as const, priority: 0.8 })),
  )

  // Tour ghép: both listing pages and every published tour.
  for (const market of ['INTERNATIONAL', 'DOMESTIC'] as const) {
    const { tours: groupTours } = await getGroupTours(market)
    const basePath = GROUP_TOUR_PATHS[market]
    tourRoutes.push(
      { url: `${SITE_URL}${basePath}`, changeFrequency: 'daily' as const, priority: 0.9 },
      ...groupTours.map((tour) => ({
        url: `${SITE_URL}${basePath}/${tour.slug}`,
        ...(tour.updatedAt ? { lastModified: tour.updatedAt } : {}),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      })),
    )
  }

  // Chương trình mẫu tour đoàn (CMS key chuong-trinh-mau): list + every program shown on the web.
  const samples = await getCmsPageContent('chuong-trinh-mau')
  tourRoutes.push(
    { url: `${SITE_URL}${SAMPLE_PROGRAMS_PATH}`, changeFrequency: 'weekly' as const, priority: 0.7 },
    ...visiblePrograms(samples).map((p) => ({ url: `${SITE_URL}${sampleProgramPath(p.slug)}`, changeFrequency: 'monthly' as const, priority: 0.6 })),
  )

  // Tour học sinh, sinh viên: mỗi chương trình mẫu đang hiện có trang riêng (owner 21/12/2026).
  const studentTours = await getCmsPageContent('tour-hoc-sinh-sinh-vien')
  for (const { featured, more } of programsByLevel(studentTours)) {
    tourRoutes.push(
      ...[...featured, ...more].map((p) => ({ url: `${SITE_URL}${studentProgramPath(p.slug)}`, changeFrequency: 'monthly' as const, priority: 0.6 })),
    )
  }
  if (studentTours.letter.enabled) tourRoutes.push({ url: `${SITE_URL}/tour-hoc-sinh-sinh-vien/thu-ngo`, changeFrequency: 'monthly', priority: 0.5 })

  // Footer policy pages: listed only once switched on in Admin (mục 12).
  const policyRoutes: MetadataRoute.Sitemap = (await getPolicyPages())
    .filter((p) => p.live)
    .map((p) => ({ url: `${SITE_URL}${p.path}`, changeFrequency: 'yearly' as const, priority: 0.3 }))
  // Tuyển dụng (mục 17): only while switched on.
  if (await isCareersPageLive()) policyRoutes.push({ url: `${SITE_URL}/tuyen-dung`, changeFrequency: 'monthly', priority: 0.3 })

  // De-duplicate by URL: the sitemap must never list the same page twice.
  const seen = new Set<string>()
  return [...staticRoutes, ...policyRoutes, ...insuranceArticleRoutes, ...tourRoutes, ...contentRoutes, ...showroomRoutes].filter((entry) => {
    if (seen.has(entry.url)) return false
    seen.add(entry.url)
    return true
  })
}
