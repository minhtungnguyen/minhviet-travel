/**
 * "Where is this photo used?" for the Media Library delete flow.
 *
 * The website points at a Library photo in two ways:
 *   1. by asset id: article cover (`content_articles.featured_media_id`),
 *      image/gallery blocks in an article body (`mediaId`), SEO/Open Graph
 *      image, author avatar, brand logo, destination, staff avatar. Public
 *      pages only resolve ids whose row has `deleted_at is null`, so moving
 *      such a photo to the trash breaks it on the website at once.
 *   2. by public URL (`.../media-public/<storage_path>`): promo banners,
 *      Share Kit posts, showroom area covers, URLs pasted into an article.
 *      Those keep working while the row is in the trash (the file stays in
 *      Storage), but would break the day the file is purged.
 *
 * Both kinds block "move to trash", so the trash only ever holds photos
 * nobody uses and a later purge cannot break the website.
 *
 * `matchMediaUsages` is pure (unit-tested); `loadMediaUsageSources` reads
 * the rows. Add any new table that stores Library photos to both.
 */

import { isMissingProgramsTable } from '@/lib/custom-tour/programs-store'

export type MediaUsageKind = 'article' | 'deal' | 'seo' | 'author' | 'banner' | 'share_kit' | 'showroom_area' | 'group_tour' | 'custom_tour' | 'other'

export type MediaUsage = {
  kind: MediaUsageKind
  /** What it is, e.g. the article title or banner name. */
  label: string
  /** Where on it, e.g. "Ảnh bìa · Đã đăng". */
  detail: string
  /** Admin page where the photo can be replaced, when there is one. */
  href: string | null
}

export type UsageAsset = { id: string; storagePath: string }

export type UsageArticleRow = {
  id: string
  title: string
  status: string
  primary_category_id: string | null
  featured_media_id: string | null
  cover_image_path: string | null
  body: unknown
  /** Ưu đãi only: holds the partner / supplier logo URL. */
  deal?: unknown
}

export type MediaUsageSources = {
  articles: UsageArticleRow[]
  /** content_categories ids of the Ưu đãi board (deals are articles too). */
  dealCategoryIds: string[]
  /** Header photos of the /uu-dai page (content_categories.landing). */
  dealLandings?: { id: string; landing: unknown }[]
  seo: { entity_type: string; entity_id: string; og_image_media_id: string | null; featured_image_media_id: string | null }[]
  authors: { id: string; display_name: string; avatar_media_id: string | null }[]
  banners: { id: string; name: string; image_desktop: string | null; image_mobile: string | null }[]
  shareKit: { id: string; content_title: string; image_url: string | null }[]
  showroomAreas: { id: string; name: string; kind: string; cover_image: string | null }[]
  /** Tour ghép photo galleries ([{ src, alt }]), drafts included. */
  groupTours?: { id: string; name: string; gallery: unknown }[]
  /** Chương trình mẫu Tour thiết kế riêng, bản nháp và bản trên web. */
  customPrograms?: { id: string; slug: string; draft: unknown; content: unknown }[]
  /** Rows of the remaining id columns (brand logo, destination, staff avatar). */
  otherIdRefs: { mediaId: string; label: string }[]
}

export const EMPTY_USAGE_SOURCES: MediaUsageSources = {
  articles: [],
  dealCategoryIds: [],
  seo: [],
  authors: [],
  banners: [],
  shareKit: [],
  showroomAreas: [],
  groupTours: [],
  customPrograms: [],
  otherIdRefs: [],
}

const ARTICLE_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  SCHEDULED: 'Hẹn giờ đăng',
  PUBLISHED: 'Đã đăng',
  ARCHIVED: 'Lưu trữ',
}

/** Raw and URL-encoded forms of a storage path, as they appear inside a public URL. */
function pathNeedles(storagePath: string): string[] {
  const raw = storagePath.trim()
  if (!raw) return []
  const encoded = raw.split('/').map(encodeURIComponent).join('/')
  // A photo sent for one article is shown through its drawn cover (lib/brand-cover/cover.ts, sentPhotoPath).
  const sent = /^tin-bai\/([0-9a-f-]{36}\/[0-9a-f]{10})\.webp$/.exec(raw)
  return [...new Set([`media-public/${raw}`, `media-public/${encoded}`, ...(sent ? [`/anh-bia/${sent[1]}`] : [])])]
}

/** True when a URL / text points at this asset's public file. */
export function textReferencesPath(text: string | null | undefined, storagePath: string): boolean {
  if (!text) return false
  return pathNeedles(storagePath).some((needle) => text.includes(needle))
}

/** Every Library id used by an article body's image and gallery blocks. */
export function bodyMediaIds(body: unknown): Set<string> {
  const ids = new Set<string>()
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (key === 'mediaId' && typeof value === 'string' && value) ids.add(value)
        else visit(value)
      }
    }
  }
  visit(body)
  return ids
}

/** Usages per asset id (assets that are not used get an empty list). */
export function matchMediaUsages(assets: UsageAsset[], sources: MediaUsageSources): Map<string, MediaUsage[]> {
  const result = new Map<string, MediaUsage[]>(assets.map((a) => [a.id, []]))
  const add = (assetId: string, usage: MediaUsage) => result.get(assetId)?.push(usage)
  const dealCategories = new Set(sources.dealCategoryIds)

  for (const article of sources.articles) {
    const isDeal = article.primary_category_id ? dealCategories.has(article.primary_category_id) : false
    const kind: MediaUsageKind = isDeal ? 'deal' : 'article'
    const href = isDeal ? `/admin/uu-dai/${article.id}` : `/admin/tin-tuc/${article.id}`
    const status = ARTICLE_STATUS_LABEL[article.status] ?? article.status
    const bodyIds = bodyMediaIds(article.body)
    const bodyText = article.body == null ? '' : JSON.stringify(article.body)
    for (const asset of assets) {
      const places: string[] = []
      if (article.featured_media_id === asset.id || textReferencesPath(article.cover_image_path, asset.storagePath)) places.push('Ảnh bìa')
      if (bodyIds.has(asset.id) || textReferencesPath(bodyText, asset.storagePath)) places.push('Ảnh trong bài')
      if (article.deal && textReferencesPath(JSON.stringify(article.deal), asset.storagePath)) places.push('Logo đối tác')
      if (places.length) add(asset.id, { kind, label: article.title, detail: `${places.join(' + ')} · ${status}`, href })
    }
  }

  for (const { landing } of sources.dealLandings ?? []) {
    if (!landing) continue
    const text = JSON.stringify(landing)
    for (const asset of assets) {
      if (textReferencesPath(text, asset.storagePath)) add(asset.id, { kind: 'deal', label: 'Trang Ưu đãi', detail: 'Ảnh đầu trang Ưu đãi', href: '/admin/uu-dai' })
    }
  }

  for (const row of sources.seo) {
    for (const asset of assets) {
      if (row.og_image_media_id !== asset.id && row.featured_image_media_id !== asset.id) continue
      const article = row.entity_type === 'content_article' ? sources.articles.find((a) => a.id === row.entity_id) : undefined
      add(asset.id, {
        kind: 'seo',
        label: article?.title ?? 'Thiết lập SEO',
        detail: 'Ảnh chia sẻ mạng xã hội (SEO/Open Graph)',
        href: article ? `/admin/tin-tuc/${article.id}` : null,
      })
    }
  }

  for (const author of sources.authors) {
    for (const asset of assets) {
      if (author.avatar_media_id === asset.id) add(asset.id, { kind: 'author', label: author.display_name, detail: 'Ảnh đại diện tác giả', href: null })
    }
  }

  for (const banner of sources.banners) {
    for (const asset of assets) {
      const places: string[] = []
      if (textReferencesPath(banner.image_desktop, asset.storagePath)) places.push('Ảnh máy tính')
      if (textReferencesPath(banner.image_mobile, asset.storagePath)) places.push('Ảnh điện thoại')
      if (places.length) add(asset.id, { kind: 'banner', label: banner.name, detail: `Banner quảng cáo · ${places.join(' + ')}`, href: `/admin/banner/${banner.id}` })
    }
  }

  for (const post of sources.shareKit) {
    for (const asset of assets) {
      if (textReferencesPath(post.image_url, asset.storagePath)) add(asset.id, { kind: 'share_kit', label: post.content_title, detail: 'Bài chia sẻ mạng xã hội (Share Kit)', href: '/admin/chia-se' })
    }
  }

  for (const area of sources.showroomAreas) {
    for (const asset of assets) {
      if (textReferencesPath(area.cover_image, asset.storagePath)) {
        add(asset.id, {
          kind: 'showroom_area',
          label: area.name,
          detail: `Ảnh bìa khu vực ${area.kind === 'HOTEL' ? 'khách sạn' : 'du thuyền'}`,
          href: `/admin/showroom?kind=${area.kind === 'HOTEL' ? 'HOTEL' : 'CRUISE'}`,
        })
      }
    }
  }

  for (const program of sources.customPrograms ?? []) {
    const text = JSON.stringify([program.draft, program.content])
    const title = (program.draft as { title?: unknown } | null)?.title
    for (const asset of assets) {
      if (!textReferencesPath(text, asset.storagePath)) continue
      add(asset.id, { kind: 'custom_tour', label: typeof title === 'string' ? title : program.slug, detail: 'Ảnh chương trình mẫu', href: `/admin/tour-doan/${program.slug}` })
    }
  }
  for (const tour of sources.groupTours ?? []) {
    const images = Array.isArray(tour.gallery) ? (tour.gallery as { src?: unknown }[]) : []
    for (const asset of assets) {
      const at = images.findIndex((image) => typeof image?.src === 'string' && textReferencesPath(image.src, asset.storagePath))
      if (at >= 0) add(asset.id, { kind: 'group_tour', label: tour.name, detail: at === 0 ? 'Ảnh bìa tour ghép' : `Ảnh thứ ${at + 1} của tour ghép`, href: `/admin/tour-ghep/${tour.id}` })
    }
  }

  for (const ref of sources.otherIdRefs) {
    if (result.has(ref.mediaId)) add(ref.mediaId, { kind: 'other', label: ref.label, detail: 'Dữ liệu hệ thống', href: null })
  }

  return result
}

/** Minimal query surface used below (a Supabase client satisfies it). */
type Db = { from: (table: string) => any } // eslint-disable-line @typescript-eslint/no-explicit-any

type Result<T> = { data: T[] | null; error: { message: string } | null }

async function rows<T>(promise: PromiseLike<Result<T>>, what: string): Promise<T[]> {
  const { data, error } = await promise
  // Fail closed: an unreadable source must never look like "not used".
  if (error) throw new Error(`Không kiểm tra được nơi dùng ảnh (${what}): ${error.message}`)
  return data ?? []
}

/**
 * Reads every row that can hold a Library photo. Call it with the
 * service-role client, after the caller's permission was checked: the check
 * has to see banners, drafts and Share Kit posts the caller may not be
 * allowed to read, or it would report "not used" for a photo that is.
 */
export async function loadMediaUsageSources(db: Db, assets: UsageAsset[], dealCategorySlug: string): Promise<MediaUsageSources> {
  if (!assets.length) return EMPTY_USAGE_SOURCES
  const ids = assets.map((a) => a.id)
  const [articles, dealCategories, seo, authors, banners, shareKit, showroomAreas, groupTours, customPrograms, brands, destinations, profiles] = await Promise.all([
    rows<UsageArticleRow>(
      db.from('content_articles').select('id, title, status, primary_category_id, featured_media_id, cover_image_path, body, deal').is('deleted_at', null),
      'bài viết',
    ),
    rows<{ id: string; landing: unknown }>(db.from('content_categories').select('id, landing').ilike('slug', dealCategorySlug), 'chuyên mục'),
    rows<MediaUsageSources['seo'][number]>(
      db
        .from('seo_metadata')
        .select('entity_type, entity_id, og_image_media_id, featured_image_media_id')
        .or(`og_image_media_id.in.(${ids.join(',')}),featured_image_media_id.in.(${ids.join(',')})`),
      'SEO',
    ),
    rows<MediaUsageSources['authors'][number]>(db.from('content_authors').select('id, display_name, avatar_media_id').in('avatar_media_id', ids), 'tác giả'),
    rows<MediaUsageSources['banners'][number]>(db.from('promo_banners').select('id, name, image_desktop, image_mobile').is('deleted_at', null), 'banner'),
    rows<MediaUsageSources['shareKit'][number]>(
      db.from('share_kit_posts').select('id, content_title, image_url').not('image_url', 'is', null).not('status', 'in', '(archived,rejected)'),
      'Share Kit',
    ),
    rows<MediaUsageSources['showroomAreas'][number]>(db.from('showroom_areas').select('id, name, kind, cover_image').not('cover_image', 'is', null), 'showroom'),
    rows<NonNullable<MediaUsageSources['groupTours']>[number]>(db.from('group_tours').select('id, name, gallery').is('deleted_at', null), 'tour ghép'),
    // Before SQL 0078 the table does not exist: nothing there can use a photo.
    rows<NonNullable<MediaUsageSources['customPrograms']>[number]>(
      db.from('custom_tour_programs').select('id, slug, draft, content').is('deleted_at', null).then((r: Result<never>) => (isMissingProgramsTable(r.error) ? { data: [], error: null } : r)),
      'chương trình mẫu',
    ),
    rows<{ logo_media_id: string; name: string }>(db.from('brands').select('logo_media_id, name').in('logo_media_id', ids), 'thương hiệu'),
    rows<{ media_asset_id: string }>(db.from('destinations').select('media_asset_id').in('media_asset_id', ids), 'điểm đến'),
    rows<{ avatar_media_id: string }>(db.from('user_profiles').select('avatar_media_id').in('avatar_media_id', ids), 'tài khoản'),
  ])
  return {
    articles,
    dealCategoryIds: dealCategories.map((c) => c.id),
    dealLandings: dealCategories,
    seo,
    authors,
    banners,
    shareKit,
    showroomAreas,
    groupTours,
    customPrograms,
    otherIdRefs: [
      ...brands.map((b) => ({ mediaId: b.logo_media_id, label: `Logo thương hiệu ${b.name}` })),
      ...destinations.map((d) => ({ mediaId: d.media_asset_id, label: 'Ảnh điểm đến (dữ liệu gốc)' })),
      ...profiles.map((p) => ({ mediaId: p.avatar_media_id, label: 'Ảnh đại diện tài khoản nhân viên' })),
    ],
  }
}

export type MediaUsageFinder = (assets: UsageAsset[]) => Promise<Map<string, MediaUsage[]>>
