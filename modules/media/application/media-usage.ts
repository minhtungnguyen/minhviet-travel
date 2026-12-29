/**
 * "Where is this photo used?" for the Media Library delete flow.
 *
 * The website points at a Library photo in two ways:
 *   1. by asset id: article cover (`content_articles.featured_media_id`),
 *      image/gallery blocks in an article body (`mediaId`), SEO/Open Graph
 *      image, author avatar, brand logo, destination, staff avatar. Public
 *      pages only resolve ids whose row has `deleted_at is null`, so moving
 *      such a photo to the trash breaks it on the website at once.
 *   2. by public URL (`.../media-public/<storage_path>` or `/kho-anh/<storage_path>`): promo banners,
 *      Share Kit posts, showroom area covers, URLs pasted into an article,
 *      partner logos, hotel/ship and combo galleries, page content, visa
 *      photos, passport samples and forms of a tour, website settings.
 *      Those keep working while the row is in the trash (the file stays in
 *      Storage), but would break the day the file is purged.
 *
 * Both kinds block "move to trash", so the trash only ever holds photos
 * nobody uses and a later purge cannot break the website. An article, tour,
 * banner... sitting in the shared trash (/admin/thung-rac) still counts as a
 * user of its photos: restoring it must bring it back whole.
 *
 * `matchMediaUsages` is pure (unit-tested); `loadMediaUsageSources` reads
 * the rows. A new table that stores Library photos goes in the loader (most
 * need one more `textRefs` entry) and in MEDIA_USAGE_COLUMNS: a test reads
 * the migrations and fails when a photo column is missing there.
 */
import { coverPhotoOfPath, photoKey } from '@/lib/brand-cover/cover'
import { LIBRARY_PATH } from '@/lib/media/library-url'
import { publicMediaUrl } from '@/lib/media/media-store'
import { isMissingProgramsTable } from '@/lib/programs/program-table'
import { SAMPLE_PROGRAMS_ADMIN_PATH } from '@/lib/custom-tour/sample-programs-content'
import { STUDENT_PROGRAMS_ADMIN_PATH } from '@/lib/student-tours/student-tours-content'

export type MediaUsageKind = 'article' | 'deal' | 'seo' | 'author' | 'banner' | 'share_kit' | 'showroom_area' | 'group_tour' | 'custom_tour' | 'student_tour' | 'showroom' | 'combo' | 'partner' | 'page_content' | 'visa' | 'setting' | 'other'

/** Every column that can hold a Library photo, as `table.column`. */
export const MEDIA_USAGE_COLUMNS = [
  'content_articles.featured_media_id',
  'content_articles.cover_image_path',
  'content_authors.avatar_media_id',
  'seo_metadata.og_image_media_id',
  'seo_metadata.featured_image_media_id',
  'promo_banners.image_desktop',
  'promo_banners.image_mobile',
  'share_kit_posts.image_url',
  'showroom_areas.cover_image',
  'showroom_items.gallery',
  'group_tours.gallery',
  'group_tours.passport_sample',
  'group_tours.download_forms',
  'combos.gallery',
  'partners.logo_url',
  'visa_catalog_entries.image_src',
  'attraction_products.image_url',
  'attraction_products.gallery_images',
  'attraction_venues.image_url',
  'brands.logo_media_id',
  'destinations.media_asset_id',
  'user_profiles.avatar_media_id',
  'custom_tour_programs.draft',
  'custom_tour_programs.content',
  'student_tour_programs.draft',
  'student_tour_programs.content',
] as const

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
  deleted_at?: string | null
}

/** Any other row that may name a Library photo, by id or by address, somewhere in `value`. */
export type UsageTextRef = { kind: MediaUsageKind; label: string; detail: string; href: string | null; value: unknown }

export type MediaUsageSources = {
  articles: UsageArticleRow[]
  /** content_categories ids of the Ưu đãi board (deals are articles too). */
  dealCategoryIds: string[]
  /** Header photos of the /uu-dai page (content_categories.landing). */
  dealLandings?: { id: string; landing: unknown }[]
  seo: { entity_type: string; entity_id: string; og_image_media_id: string | null; featured_image_media_id: string | null }[]
  authors: { id: string; display_name: string; avatar_media_id: string | null }[]
  banners: { id: string; name: string; image_desktop: string | null; image_mobile: string | null; deleted_at?: string | null }[]
  shareKit: { id: string; content_title: string; image_url: string | null }[]
  showroomAreas: { id: string; name: string; kind: string; cover_image: string | null }[]
  /** Tour ghép photo galleries ([{ src, alt }]), drafts included. */
  groupTours?: { id: string; name: string; gallery: unknown; passport_sample?: unknown; download_forms?: unknown; deleted_at?: string | null }[]
  /** Rows of the remaining id columns (brand logo, destination, staff avatar). */
  otherIdRefs: { mediaId: string; label: string }[]
  textRefs?: UsageTextRef[]
}

const TRASH_PATH = '/admin/thung-rac'
/** Where a photo of a trashed item is shown: the note and the link to the shared trash. */
const inTrash = (deletedAt: string | null | undefined, detail: string, href: string | null) =>
  deletedAt ? { detail: `${detail} · Đang trong Thùng rác`, href: TRASH_PATH } : { detail, href }

export const EMPTY_USAGE_SOURCES: MediaUsageSources = {
  articles: [],
  dealCategoryIds: [],
  seo: [],
  authors: [],
  banners: [],
  shareKit: [],
  showroomAreas: [],
  groupTours: [],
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
  return [
    ...new Set([`media-public/${raw}`, `media-public/${encoded}`, `${LIBRARY_PATH}${raw}`, `${LIBRARY_PATH}${encoded}`, ...(sent ? [`/anh-bia/${sent[1]}`] : [])]),
  ]
}

/** True when a URL / text points at this asset's public file. */
export function textReferencesPath(text: string | null | undefined, storagePath: string): boolean {
  if (!text) return false
  return pathNeedles(storagePath).some((needle) => text.includes(needle))
}

/** A brand cover names its photo by the key of the photo's address (lib/brand-cover), and keeps it after the photo leaves the Kho ảnh bìa. */
const drawnOnCover = (cover: string | null, storagePath: string) => {
  const key = coverPhotoOfPath(cover)
  return key !== null && key === photoKey(publicMediaUrl(storagePath))
}

const textRefersTo = (asset: UsageAsset, text: string) => text.includes(asset.id) || textReferencesPath(text, asset.storagePath)
const refersTo = (asset: UsageAsset, value: unknown) => textRefersTo(asset, JSON.stringify(value ?? null))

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
      if (article.featured_media_id === asset.id || textReferencesPath(article.cover_image_path, asset.storagePath) || drawnOnCover(article.cover_image_path, asset.storagePath)) places.push('Ảnh bìa')
      if (bodyIds.has(asset.id) || textReferencesPath(bodyText, asset.storagePath)) places.push('Ảnh trong bài')
      if (article.deal && textReferencesPath(JSON.stringify(article.deal), asset.storagePath)) places.push('Logo đối tác')
      if (places.length) add(asset.id, { kind, label: article.title, ...inTrash(article.deleted_at, article.deleted_at ? places.join(' + ') : `${places.join(' + ')} · ${status}`, href) })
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
        href: article ? (article.deleted_at ? TRASH_PATH : `/admin/tin-tuc/${article.id}`) : null,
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
      if (places.length) add(asset.id, { kind: 'banner', label: banner.name, ...inTrash(banner.deleted_at, `Banner quảng cáo · ${places.join(' + ')}`, `/admin/banner/${banner.id}`) })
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

  for (const tour of sources.groupTours ?? []) {
    const images = Array.isArray(tour.gallery) ? (tour.gallery as { src?: unknown }[]) : []
    for (const asset of assets) {
      const at = images.findIndex((image) => typeof image?.src === 'string' && textReferencesPath(image.src, asset.storagePath))
      if (at >= 0) add(asset.id, { kind: 'group_tour', label: tour.name, ...inTrash(tour.deleted_at, at === 0 ? 'Ảnh bìa tour ghép' : `Ảnh thứ ${at + 1} của tour ghép`, `/admin/tour-ghep/${tour.id}`) })
      else if (refersTo(asset, [tour.passport_sample, tour.download_forms])) {
        add(asset.id, { kind: 'group_tour', label: tour.name, ...inTrash(tour.deleted_at, 'Ảnh mẫu hộ chiếu hoặc biểu mẫu tải về', `/admin/tour-ghep/${tour.id}`) })
      }
    }
  }

  for (const ref of sources.textRefs ?? []) {
    const text = JSON.stringify(ref.value ?? null)
    for (const asset of assets) {
      if (textRefersTo(asset, text)) add(asset.id, { kind: ref.kind, label: ref.label, detail: ref.detail, href: ref.href })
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
type Query<T> = { order: (column: string) => { range: (from: number, to: number) => PromiseLike<Result<T>> } }

/** Supabase answers at most 1000 rows without saying it cut the rest. */
const PAGE = 1000

async function rows<T>(query: () => Query<T>, what: string, missing?: (error: { message: string }) => boolean): Promise<T[]> {
  const all: T[] = []
  for (;;) {
    const { data, error } = await query().order('id').range(all.length, all.length + PAGE - 1)
    // Fail closed: an unreadable source must never look like "not used".
    if (error && missing?.(error)) return []
    if (error) throw new Error(`Không kiểm tra được nơi dùng ảnh (${what}): ${error.message}`)
    all.push(...(data ?? []))
    if ((data ?? []).length < PAGE) return all
  }
}

type CmsBlockRow = {
  config: unknown
  cms_sections: { cms_page_versions: { status: string; is_current: boolean; title: string; cms_pages: { deleted_at: string | null } | null } | null } | null
}
/** Older published versions of a page are history nobody can edit, so they do not hold a photo. */
function liveOrDraft(block: CmsBlockRow) {
  const version = block.cms_sections?.cms_page_versions
  if (!version) return true
  if (version.cms_pages?.deleted_at) return false
  return version.is_current || (version.status !== 'PUBLISHED' && version.status !== 'ARCHIVED')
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
  const read = <T>(table: string, columns: string, what: string, narrow: (query: any) => any = (q) => q) => // eslint-disable-line @typescript-eslint/no-explicit-any
    rows<T>(() => narrow(db.from(table).select(columns)) as Query<T>, what)
  type Named = { id: string; name: string; deleted_at: string | null }

  const [articles, dealCategories, seo, authors, banners, shareKit, showroomAreas, groupTours, brands, destinations, profiles, showroomItems, combos, partners, blocks, visas, settings, attractionProducts, attractionVenues, customPrograms, studentPrograms] =
    await Promise.all([
      read<UsageArticleRow>('content_articles', 'id, title, status, primary_category_id, featured_media_id, cover_image_path, body, deal, deleted_at', 'bài viết'),
      read<{ id: string; landing: unknown }>('content_categories', 'id, landing', 'chuyên mục', (q) => q.ilike('slug', dealCategorySlug)),
      read<MediaUsageSources['seo'][number]>('seo_metadata', 'entity_type, entity_id, og_image_media_id, featured_image_media_id', 'SEO', (q) =>
        q.or(`og_image_media_id.in.(${ids.join(',')}),featured_image_media_id.in.(${ids.join(',')})`),
      ),
      read<MediaUsageSources['authors'][number]>('content_authors', 'id, display_name, avatar_media_id', 'tác giả', (q) => q.in('avatar_media_id', ids)),
      read<MediaUsageSources['banners'][number]>('promo_banners', 'id, name, image_desktop, image_mobile, deleted_at', 'banner'),
      read<MediaUsageSources['shareKit'][number]>('share_kit_posts', 'id, content_title, image_url', 'Share Kit', (q) =>
        q.not('image_url', 'is', null).not('status', 'in', '(archived,rejected)'),
      ),
      read<MediaUsageSources['showroomAreas'][number]>('showroom_areas', 'id, name, kind, cover_image', 'showroom', (q) => q.not('cover_image', 'is', null)),
      read<NonNullable<MediaUsageSources['groupTours']>[number]>('group_tours', 'id, name, gallery, passport_sample, download_forms, deleted_at', 'tour ghép'),
      read<{ logo_media_id: string; name: string }>('brands', 'logo_media_id, name', 'thương hiệu', (q) => q.in('logo_media_id', ids)),
      read<{ media_asset_id: string }>('destinations', 'media_asset_id', 'điểm đến', (q) => q.in('media_asset_id', ids)),
      read<{ avatar_media_id: string }>('user_profiles', 'avatar_media_id', 'tài khoản', (q) => q.in('avatar_media_id', ids)),
      read<Named & { kind: string; gallery: unknown }>('showroom_items', 'id, name, kind, gallery, deleted_at', 'du thuyền, khách sạn'),
      read<Named & { gallery: unknown }>('combos', 'id, name, gallery, deleted_at', 'combo'),
      read<Named & { logo_url: string | null }>('partners', 'id, name, logo_url, deleted_at', 'đối tác'),
      read<CmsBlockRow>('cms_blocks', 'config, cms_sections(cms_page_versions(status, is_current, title, cms_pages(deleted_at)))', 'nội dung trang'),
      read<{ name: string; image_src: string | null }>('visa_catalog_entries', 'name, image_src', 'visa', (q) => q.not('image_src', 'is', null)),
      read<{ value: unknown }>('setting_values', 'value', 'cài đặt'),
      read<{ slug: string; image_url: string | null; gallery_images: unknown }>('attraction_products', 'slug, image_url, gallery_images', 'vé vui chơi'),
      read<{ slug: string; image_url: string | null }>('attraction_venues', 'slug, image_url', 'khu vui chơi'),
      // Before SQL 0078 this table does not exist: nothing there can use a photo.
      rows<{ slug: string; draft: { title?: string } | null; content: unknown; deleted_at: string | null }>(
        () => db.from('custom_tour_programs').select('slug, draft, content, deleted_at'),
        'chương trình mẫu',
        isMissingProgramsTable,
      ),
      rows<{ slug: string; draft: { title?: string } | null; content: unknown; deleted_at: string | null }>(
        () => db.from('student_tour_programs').select('slug, draft, content, deleted_at'),
        'chương trình học sinh',
        isMissingProgramsTable,
      ),
    ])

  const textRefs: UsageTextRef[] = [
    ...showroomItems.map((r) => {
      const hotel = r.kind === 'HOTEL'
      return { kind: 'showroom' as const, label: r.name, value: r.gallery, ...inTrash(r.deleted_at, hotel ? 'Ảnh khách sạn' : 'Ảnh du thuyền', `/admin/showroom/${r.id}`) }
    }),
    ...combos.map((r) => ({ kind: 'combo' as const, label: r.name, value: r.gallery, ...inTrash(r.deleted_at, 'Ảnh combo', `/admin/combo/${r.id}`) })),
    ...partners.map((r) => ({ kind: 'partner' as const, label: r.name, value: r.logo_url, ...inTrash(r.deleted_at, 'Logo đối tác', `/admin/doi-tac/${r.id}`) })),
    ...blocks.filter(liveOrDraft).map((r) => ({ kind: 'page_content' as const, label: r.cms_sections?.cms_page_versions?.title || 'Nội dung trang', detail: 'Ảnh trong Nội dung trang', href: '/admin/noi-dung', value: r.config })),
    ...customPrograms.map((r) => ({ kind: 'custom_tour' as const, label: r.draft?.title || r.slug, value: [r.draft, r.content], ...inTrash(r.deleted_at, 'Ảnh chương trình mẫu', `${SAMPLE_PROGRAMS_ADMIN_PATH}/${r.slug}`) })),
    ...studentPrograms.map((r) => ({ kind: 'student_tour' as const, label: r.draft?.title || r.slug, value: [r.draft, r.content], ...inTrash(r.deleted_at, 'Ảnh hoặc tờ giới thiệu tour học sinh', `${STUDENT_PROGRAMS_ADMIN_PATH}/${r.slug}`) })),
    ...visas.map((r) => ({ kind: 'visa' as const, label: r.name, detail: 'Ảnh danh mục visa', href: '/admin/cms/visa', value: r.image_src })),
    ...settings.map((r) => ({ kind: 'setting' as const, label: 'Cài đặt website', detail: 'Ảnh hoặc file trong Settings', href: '/admin/settings', value: r.value })),
    ...[...attractionProducts, ...attractionVenues].map((r) => ({ kind: 'other' as const, label: r.slug, detail: 'Ảnh vé vui chơi', href: null, value: r })),
  ]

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
    otherIdRefs: [
      ...brands.map((b) => ({ mediaId: b.logo_media_id, label: `Logo thương hiệu ${b.name}` })),
      ...destinations.map((d) => ({ mediaId: d.media_asset_id, label: 'Ảnh điểm đến (dữ liệu gốc)' })),
      ...profiles.map((p) => ({ mediaId: p.avatar_media_id, label: 'Ảnh đại diện tài khoản nhân viên' })),
    ],
    textRefs,
  }
}

export type MediaUsageFinder = (assets: UsageAsset[]) => Promise<Map<string, MediaUsage[]>>
