/**
 * The shared trash of the Admin (/admin/thung-rac): what each kind of item
 * is, who may delete and restore it, and how it comes back.
 *
 * Deleting always sets `deleted_at`; the website and the lists already leave
 * those rows out. Restoring clears it and brings the item back as a draft or
 * switched off, so nothing returns to the website before someone looks at it.
 * Add a new kind here and it gets the screen, the filter and the restore button.
 */
export type TrashKind = 'tin-tuc' | 'uu-dai' | 'tour-ghep' | 'tour-doan' | 'tour-hoc-sinh' | 'showroom' | 'combo' | 'banner' | 'doi-tac' | 'binh-luan'

export const TRASH_PATH = '/admin/thung-rac'
/** The Media Library keeps its own trash tab: photos need their pictures and the "in use" check. */
export const MEDIA_TRASH_PATH = '/admin/media?view=trash'

export type TrashKindInfo = {
  kind: TrashKind
  label: string
  /** "Khôi phục <noun> này?" */
  noun: string
  table: string
  /** Columns besides id, website_id and deleted_at. Never a customer's phone or email. */
  columns: string
  /** Same right as deleting: whoever may throw it away may take it back. */
  permission: string
  /** Also needed when the row was live, or the database refuses the status change. */
  livePermission?: string
  liveStatuses?: string[]
  /** What the row becomes. */
  restored: Record<string, unknown>
  /** Shown after a restore. */
  restoredAs: string
  editHref: (id: string) => string
  /** Address or name another item may have taken meanwhile. */
  unique?: { column: 'slug' | 'name'; label: string }
  /** Column that says who deleted it. */
  deletedBy: 'updated_by' | 'moderated_by'
  audit: { action: string; entityType: string }
}

const ARTICLE = {
  table: 'content_articles',
  columns: 'title, slug, status, primary_category_id, updated_by',
  permission: 'content.article.delete',
  livePermission: 'content.article.publish',
  liveStatuses: ['PUBLISHED', 'SCHEDULED'],
  restored: { status: 'DRAFT', scheduled_publish_at: null },
  restoredAs: 'Bản nháp',
  unique: { column: 'slug', label: 'Đường dẫn' },
  deletedBy: 'updated_by',
  audit: { action: 'content.article.restored', entityType: 'content_article' },
} as const satisfies Partial<TrashKindInfo>

export const TRASH_KINDS: TrashKindInfo[] = [
  { ...ARTICLE, liveStatuses: [...ARTICLE.liveStatuses], kind: 'tin-tuc', label: 'Tin tức', noun: 'bài viết', editHref: (id) => `/admin/tin-tuc/${id}` },
  { ...ARTICLE, liveStatuses: [...ARTICLE.liveStatuses], kind: 'uu-dai', label: 'Ưu đãi', noun: 'ưu đãi', editHref: (id) => `/admin/uu-dai/${id}` },
  {
    kind: 'tour-ghep',
    label: 'Tour ghép',
    noun: 'tour',
    table: 'group_tours',
    columns: 'name, slug, status, market, internal_code, code, updated_by',
    permission: 'group_tour.manage',
    livePermission: 'group_tour.publish',
    liveStatuses: ['PUBLISHED'],
    restored: { status: 'DRAFT' },
    restoredAs: 'Nháp',
    editHref: (id) => `/admin/tour-ghep/${id}`,
    unique: { column: 'slug', label: 'Đường dẫn' },
    deletedBy: 'updated_by',
    audit: { action: 'group_tour.restored', entityType: 'group_tour' },
  },
  {
    kind: 'tour-doan',
    label: 'Tour đoàn thiết kế riêng',
    noun: 'chương trình',
    table: 'custom_tour_programs',
    columns: 'title:draft->>title, slug, updated_by',
    // Deleting also switches the programme off, so taking it back never needs the publish right.
    permission: 'cms.page.update',
    restored: { is_visible: false },
    restoredAs: 'Chưa hiện trên web',
    editHref: (id) => `/admin/tour-doan/${id}`,
    unique: { column: 'slug', label: 'Đường dẫn' },
    deletedBy: 'updated_by',
    audit: { action: 'custom_tour_program.restored', entityType: 'custom_tour_program' },
  },
  {
    kind: 'tour-hoc-sinh',
    label: 'Tour học sinh, sinh viên',
    noun: 'chương trình',
    table: 'student_tour_programs',
    columns: 'title:draft->>title, slug, updated_by',
    permission: 'cms.page.update',
    restored: { is_visible: false },
    restoredAs: 'Chưa hiện trên web',
    editHref: (id) => `/admin/tour-hoc-sinh/${id}`,
    unique: { column: 'slug', label: 'Đường dẫn' },
    deletedBy: 'updated_by',
    audit: { action: 'student_tour_program.restored', entityType: 'student_tour_program' },
  },
  {
    kind: 'showroom',
    label: 'Du thuyền & Khách sạn',
    noun: 'mục',
    table: 'showroom_items',
    columns: 'name, slug, status, kind, updated_by',
    permission: 'showroom.manage',
    livePermission: 'showroom.publish',
    liveStatuses: ['PUBLISHED'],
    restored: { status: 'DRAFT' },
    restoredAs: 'Nháp',
    editHref: (id) => `/admin/showroom/${id}`,
    unique: { column: 'slug', label: 'Đường dẫn' },
    deletedBy: 'updated_by',
    audit: { action: 'showroom.item.restored', entityType: 'showroom_item' },
  },
  {
    kind: 'combo',
    label: 'Combo',
    noun: 'combo',
    table: 'combos',
    columns: 'name, slug, status, departure_city, updated_by',
    permission: 'combo.manage',
    livePermission: 'combo.publish',
    liveStatuses: ['PUBLISHED'],
    restored: { status: 'DRAFT' },
    restoredAs: 'Nháp',
    editHref: (id) => `/admin/combo/${id}`,
    unique: { column: 'slug', label: 'Đường dẫn' },
    deletedBy: 'updated_by',
    audit: { action: 'combo.restored', entityType: 'combo' },
  },
  {
    kind: 'banner',
    label: 'Banner',
    noun: 'banner',
    table: 'promo_banners',
    columns: 'name, link_url, updated_by',
    permission: 'cms.banner.manage',
    restored: { is_active: false },
    restoredAs: 'Đang tắt',
    editHref: (id) => `/admin/banner/${id}`,
    deletedBy: 'updated_by',
    audit: { action: 'promo_banner.restore', entityType: 'promo_banner' },
  },
  {
    kind: 'doi-tac',
    label: 'Đối tác',
    noun: 'đối tác',
    table: 'partners',
    columns: 'name, website_url, updated_by',
    permission: 'cms.partner.manage',
    restored: { is_active: false },
    restoredAs: 'Đang ẩn',
    editHref: (id) => `/admin/doi-tac/${id}`,
    unique: { column: 'name', label: 'Tên đối tác' },
    deletedBy: 'updated_by',
    audit: { action: 'partner.restore', entityType: 'partner' },
  },
  {
    kind: 'binh-luan',
    label: 'Bình luận',
    noun: 'bình luận',
    table: 'page_comments',
    columns: 'author_name, body, page_title, page_path, status, moderated_by',
    permission: 'comment.moderate',
    restored: { status: 'PENDING' },
    restoredAs: 'Chờ duyệt',
    editHref: () => '/admin/binh-luan?trang_thai=PENDING',
    deletedBy: 'moderated_by',
    audit: { action: 'comment.restore', entityType: 'page_comment' },
  },
]

export const trashKind = (kind: string): TrashKindInfo | undefined => TRASH_KINDS.find((k) => k.kind === kind)
export const TRASH_PERMISSIONS = [...new Set(TRASH_KINDS.map((k) => k.permission))]
export const trashHref = (kind: TrashKind) => `${TRASH_PATH}?loai=${kind}`

export type TrashRow = { kind: TrashKind; id: string; title: string; detail: string; deletedAt: string; deletedBy: string | null }

type Raw = Record<string, unknown>
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const short = (value: string, max: number) => (value.length > max ? `${value.slice(0, max).trimEnd()}…` : value)

/** One line of the trash list out of a database row. */
export function toTrashRow(info: TrashKindInfo, r: Raw): TrashRow {
  const comment = info.kind === 'binh-luan'
  const details: Record<TrashKind, string> = {
    'tin-tuc': `/tin-tuc/${text(r.slug)}`,
    'uu-dai': `/uu-dai/${text(r.slug)}`,
    'tour-ghep': [text(r.internal_code) || text(r.code), r.market === 'DOMESTIC' ? 'Trong nước' : 'Quốc tế'].filter(Boolean).join(' · '),
    'tour-doan': `/tour-thiet-ke/chuong-trinh-mau/${text(r.slug)}`,
    'tour-hoc-sinh': `/tour-hoc-sinh-sinh-vien/${text(r.slug)}`,
    showroom: r.kind === 'HOTEL' ? 'Khách sạn' : 'Du thuyền',
    combo: text(r.departure_city) && `Từ ${text(r.departure_city)}`,
    banner: text(r.link_url),
    'doi-tac': text(r.website_url),
    'binh-luan': text(r.page_title) || text(r.page_path),
  }
  return {
    kind: info.kind,
    id: String(r.id),
    title: comment ? `${text(r.author_name)}: ${short(text(r.body), 120)}` : text(r.title) || text(r.name) || 'Không có tên',
    detail: details[info.kind],
    deletedAt: String(r.deleted_at),
    deletedBy: text(r[info.deletedBy]) || null,
  }
}
