/**
 * Vietnamese labels for every permission key in the `permissions` table
 * (65 keys on production, 13/12/2026), grouped into the areas staff
 * recognise. Pure data + helpers, no Supabase import, so the Staff
 * screen ("Được làm gì" tab) and its tests share one source.
 *
 * A key missing from this map still shows up (under "Khác", with the raw
 * key) — new permissions never disappear from the screen silently.
 */

export type PermissionArea = {
  key: string
  label: string
}

export const PERMISSION_AREAS: PermissionArea[] = [
  { key: 'content', label: 'Tin tức & bài viết' },
  { key: 'product', label: 'Tour ghép, du thuyền, khách sạn, vé' },
  { key: 'website', label: 'Trang web, banner, SEO' },
  { key: 'media', label: 'Thư viện ảnh' },
  { key: 'sales', label: 'Khách hàng, lead, báo giá' },
  { key: 'marketing', label: 'Tiếp thị & chia sẻ' },
  { key: 'ai', label: 'AI Hub' },
  { key: 'finance', label: 'Tài chính' },
  { key: 'system', label: 'Tài khoản, quyền, cài đặt hệ thống' },
  { key: 'other', label: 'Khác' },
]

type PermissionMeta = {
  area: PermissionArea['key']
  label: string
  /** Sensitive = publishes to the public, deletes, moves money, exports data or changes who can do what. */
  sensitive?: boolean
}

export const PERMISSION_META: Record<string, PermissionMeta> = {
  'content.article.read': { area: 'content', label: 'Xem bài viết' },
  'content.article.create': { area: 'content', label: 'Tạo bài viết nháp' },
  'content.article.update': { area: 'content', label: 'Sửa bài viết nháp' },
  'content.article.review': { area: 'content', label: 'Duyệt bài (chấp nhận / trả lại)' },
  'content.article.publish': { area: 'content', label: 'Xuất bản / gỡ bài lên web', sensitive: true },
  'content.article.delete': { area: 'content', label: 'Xóa bài viết', sensitive: true },
  'content.author.manage': { area: 'content', label: 'Quản lý tác giả' },
  'content.taxonomy.manage': { area: 'content', label: 'Quản lý chuyên mục, chủ đề' },
  'comment.read': { area: 'content', label: 'Xem bình luận' },
  'comment.moderate': { area: 'content', label: 'Duyệt / ẩn bình luận' },

  'group_tour.read': { area: 'product', label: 'Xem tour ghép' },
  'group_tour.manage': { area: 'product', label: 'Tạo / sửa tour ghép' },
  'group_tour.publish': { area: 'product', label: 'Xuất bản tour ghép lên web', sensitive: true },
  'group_tour.cost.read': { area: 'finance', label: 'Xem giá vốn tour ghép', sensitive: true },
  'group_tour.cost.update': { area: 'finance', label: 'Sửa giá vốn tour ghép', sensitive: true },
  'supplier.read': { area: 'product', label: 'Xem nhà cung cấp', sensitive: true },
  'supplier.manage': { area: 'product', label: 'Thêm / sửa nhà cung cấp', sensitive: true },
  'supplier.docs.read': { area: 'product', label: 'Xem hồ sơ nhà cung cấp (link Drive ảnh, khuyến mại)' },
  'supplier.rates.read': { area: 'finance', label: 'Mở ngăn khóa nhà cung cấp (giá TA, chính sách bán, hợp đồng)', sensitive: true },
  'supplier.docs.manage': { area: 'product', label: 'Thêm / sửa tài liệu, khuyến mại của nhà cung cấp', sensitive: true },
  'showroom.read': { area: 'product', label: 'Xem du thuyền / khách sạn' },
  'showroom.manage': { area: 'product', label: 'Tạo / sửa du thuyền / khách sạn' },
  'showroom.publish': { area: 'product', label: 'Xuất bản du thuyền / khách sạn', sensitive: true },
  'attraction_ticket.product.write': { area: 'product', label: 'Sửa sản phẩm vé vui chơi' },
  'attraction_ticket.venue.write': { area: 'product', label: 'Sửa khu vui chơi' },
  'attraction_ticket.category.write': { area: 'product', label: 'Sửa nhóm vé' },
  'attraction_ticket.content.publish': { area: 'product', label: 'Xuất bản nội dung vé', sensitive: true },
  'attraction_ticket.booking.read': { area: 'product', label: 'Xem đơn vé' },
  'attraction_ticket.booking.cancel': { area: 'product', label: 'Hủy đơn vé', sensitive: true },
  'attraction_ticket.sync.read': { area: 'product', label: 'Xem đồng bộ vé' },
  'attraction_ticket.sync.trigger': { area: 'product', label: 'Chạy đồng bộ vé' },
  'master_data.destination.update': { area: 'product', label: 'Sửa điểm đến' },
  'master_data.manage': { area: 'product', label: 'Quản lý danh mục gốc' },

  'cms.page.read': { area: 'website', label: 'Xem nội dung trang' },
  'cms.page.create': { area: 'website', label: 'Tạo trang' },
  'cms.page.update': { area: 'website', label: 'Sửa nội dung trang' },
  'cms.page.publish': { area: 'website', label: 'Xuất bản trang', sensitive: true },
  'cms.page.delete': { area: 'website', label: 'Xóa trang', sensitive: true },
  'cms.banner.read': { area: 'website', label: 'Xem banner' },
  'cms.banner.manage': { area: 'website', label: 'Quản lý banner, popup' },
  'cms.partner.read': { area: 'website', label: 'Xem đối tác' },
  'cms.partner.manage': { area: 'website', label: 'Quản lý đối tác, ưu đãi' },
  'cms.faq.update': { area: 'website', label: 'Sửa Hỏi đáp' },
  'cms.navigation.update': { area: 'website', label: 'Sửa menu web' },
  'cms.announcement.update': { area: 'website', label: 'Sửa thông báo' },
  'cms.template.manage': { area: 'website', label: 'Quản lý mẫu trang' },
  'seo.metadata.update': { area: 'website', label: 'Sửa SEO' },
  'seo.redirect.update': { area: 'website', label: 'Sửa chuyển hướng link' },

  'media.asset.read': { area: 'media', label: 'Xem thư viện ảnh' },
  'media.asset.upload': { area: 'media', label: 'Tải ảnh lên / chuyển vào thùng rác' },

  'forms.submission.read': { area: 'sales', label: 'Xem lead / yêu cầu tư vấn' },
  'forms.submission.assign': { area: 'sales', label: 'Giao lead cho nhân viên' },
  'forms.definition.manage': { area: 'sales', label: 'Sửa biểu mẫu tư vấn' },
  'customer.export': { area: 'sales', label: 'Xuất dữ liệu khách hàng', sensitive: true },
  'sales.deal_value.manage': { area: 'sales', label: 'Sửa giá trị cơ hội' },
  'quote.discount.approve': { area: 'sales', label: 'Duyệt giảm giá báo giá', sensitive: true },

  'share_kit.create': { area: 'marketing', label: 'Soạn bài chia sẻ' },
  'share_kit.approve': { area: 'marketing', label: 'Duyệt bài chia sẻ' },
  'campaign.send': { area: 'marketing', label: 'Gửi chiến dịch email/tin nhắn', sensitive: true },

  'ai_import.run': { area: 'ai', label: 'Nhập bằng AI (tạo bản nháp)' },
  'ai_import.approve': { area: 'ai', label: 'Duyệt kết quả Nhập bằng AI', sensitive: true },
  'ai_import.accept_incomplete': { area: 'ai', label: 'Chấp nhận bản AI còn thiếu, nhập và đăng ngay', sensitive: true },
  'ai_import.self_approve': { area: 'ai', label: 'Tự nhập tour từ file mình tải lên', sensitive: true },

  'ai_marketing.run': { area: 'ai', label: 'Chạy Trợ lý truyền thông' },
  'ai_marketing.manage': { area: 'ai', label: 'Sửa chủ đề và nguồn tin của Trợ lý truyền thông' },
  'sales_assistant.run': { area: 'ai', label: 'Dùng Trợ lý bán hàng (soạn tin trả lời khách)' },
  'ai_hub.control': { area: 'ai', label: 'Bật/tắt từng AI, dừng tất cả AI', sensitive: true },

  'finance.cost.read': { area: 'finance', label: 'Xem giá vốn', sensitive: true },
  'finance.cost.update': { area: 'finance', label: 'Sửa giá vốn', sensitive: true },

  'user.manage': { area: 'system', label: 'Quản lý tài khoản nhân viên', sensitive: true },
  'role.manage': { area: 'system', label: 'Sửa vai trò và quyền', sensitive: true },
  'audit.read': { area: 'system', label: 'Xem nhật ký hệ thống' },
  'integration.manage': { area: 'system', label: 'Quản lý kết nối ngoài', sensitive: true },
  'settings.organization.update': { area: 'system', label: 'Sửa thông tin công ty, phòng ban' },
  'settings.brand.update': { area: 'system', label: 'Sửa thương hiệu' },
  'settings.website.read': { area: 'system', label: 'Xem cài đặt web' },
  'settings.website.update': { area: 'system', label: 'Sửa cài đặt web', sensitive: true },
  'settings.definition.manage': { area: 'system', label: 'Quản lý định nghĩa cài đặt' },
}

export function permissionLabel(key: string): string {
  return PERMISSION_META[key]?.label ?? key
}

export function isSensitivePermission(key: string): boolean {
  return PERMISSION_META[key]?.sensitive === true
}

export type AccessLine = { key: string; label: string; allowed: boolean; sensitive: boolean }
export type AccessGroup = { area: string; label: string; allowed: AccessLine[]; denied: AccessLine[] }

/**
 * Splits the full permission catalog into "được làm" / "không được làm"
 * per area for one person. `catalogKeys` is every key in the
 * `permissions` table; `heldKeys` the person's effective keys.
 * Areas where the person can do nothing are kept (all denied) so the
 * screen answers "what can't they do" too. Empty areas are dropped.
 */
export function describeAccess(catalogKeys: Iterable<string>, heldKeys: Iterable<string>): AccessGroup[] {
  const held = new Set(heldKeys)
  const byArea = new Map<string, AccessGroup>()
  for (const area of PERMISSION_AREAS) byArea.set(area.key, { area: area.key, label: area.label, allowed: [], denied: [] })

  const keys = new Set(catalogKeys)
  for (const key of held) keys.add(key)

  for (const key of [...keys].sort()) {
    const meta = PERMISSION_META[key]
    const group = byArea.get(meta?.area ?? 'other')!
    const line: AccessLine = { key, label: meta?.label ?? key, allowed: held.has(key), sensitive: meta?.sensitive === true }
    ;(line.allowed ? group.allowed : group.denied).push(line)
  }

  return [...byArea.values()].filter((g) => g.allowed.length + g.denied.length > 0)
}

/**
 * Mirrors the database rule `auth_can_grant_role` (policies 0007): a
 * SUPER_ADMIN may grant anything; anyone else only a non-SUPER_ADMIN
 * role whose every permission they hold themselves. Used to show only
 * grantable roles — the database still enforces the real check.
 */
export function canGrantRole(
  role: { key: string },
  rolePermissionKeys: Iterable<string>,
  actor: { roles: string[]; permissions: Set<string> },
): boolean {
  if (actor.roles.includes('SUPER_ADMIN')) return true
  if (role.key === 'SUPER_ADMIN') return false
  for (const key of rolePermissionKeys) if (!actor.permissions.has(key)) return false
  return true
}

/**
 * Same "not stronger than you" rule applied to a person: the actor may
 * lock / unlock / re-link someone only if that person's effective
 * permissions are all held by the actor (closes "ADMIN locks the CEO",
 * risk R4). SUPER_ADMIN passes always; nobody passes for a SUPER_ADMIN
 * target unless SUPER_ADMIN themselves.
 */
export function canManagePerson(
  target: { roles: string[]; permissionKeys: Iterable<string> },
  actor: { roles: string[]; permissions: Set<string> },
): boolean {
  if (actor.roles.includes('SUPER_ADMIN')) return true
  if (target.roles.includes('SUPER_ADMIN')) return false
  for (const key of target.permissionKeys) if (!actor.permissions.has(key)) return false
  return true
}

const PUBLISH_SHORT: Record<string, string> = {
  'content.article.publish': 'tin tức',
  'group_tour.publish': 'tour ghép',
  'showroom.publish': 'du thuyền/khách sạn',
  'cms.page.publish': 'trang web',
  'attraction_ticket.content.publish': 'vé vui chơi',
}

/** Short names of what a role can put live on the public website. */
export function publishTargets(permissionKeys: Iterable<string>): string[] {
  const out: string[] = []
  for (const key of permissionKeys) if (PUBLISH_SHORT[key]) out.push(PUBLISH_SHORT[key])
  return out.sort()
}

/** Role options for pickers: grantable flag + what the role can publish. Super admin role listed last. */
export function buildRoleOptions(
  roles: { id: string; key: string; name: string; description: string | null; permissionKeys: string[] }[],
  actor: { roles: string[]; permissions: Set<string> },
) {
  return roles
    .map((r) => ({
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description,
      grantable: canGrantRole(r, r.permissionKeys, actor),
      publishes: publishTargets(r.permissionKeys),
    }))
    .sort((a, b) => Number(a.key === 'SUPER_ADMIN') - Number(b.key === 'SUPER_ADMIN') || a.name.localeCompare(b.name, 'vi'))
}
