import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
  Building2,
  PencilRuler,
  FileText,
  Image as ImageIcon,
  Package,
  Users,
  CalendarClock,
  UserCog,
  ShieldCheck,
  Settings as SettingsIcon,
  ScrollText,
  Megaphone,
  MessageCircleQuestion,
  Ship,
  Stamp,
  BadgePercent,
  GalleryHorizontalEnd,
  Newspaper,
  Handshake,
  PlaneTakeoff,
  MessagesSquare,
  ChartPie,
  Share2,
  Sparkles,
} from 'lucide-react'

/**
 * Icons are referenced by key, not by component: `app/admin/layout.tsx`
 * (a Server Component) passes nav items into `AdminShell` (a Client
 * Component), and React Server Components can only serialize plain data
 * across that boundary. A Lucide component in the props throws at render
 * time, which took `/admin` down with a server error after login.
 */
export const ADMIN_NAV_ICONS = {
  partners: Handshake,
  dashboard: LayoutDashboard,
  cms: FileText,
  media: ImageIcon,
  announcements: Megaphone,
  products: Package,
  leads: Users,
  sourceReport: ChartPie,
  customers: Building2,
  shareKit: Share2,
  bookings: CalendarClock,
  users: UserCog,
  roles: ShieldCheck,
  settings: SettingsIcon,
  auditLogs: ScrollText,
  pageContent: PencilRuler,
  banners: GalleryHorizontalEnd,
  deals: BadgePercent,
  faqs: MessageCircleQuestion,
  showroom: Ship,
  groupTours: PlaneTakeoff,
  aiImport: Sparkles,
  visa: Stamp,
  news: Newspaper,
  comments: MessagesSquare,
} satisfies Record<string, LucideIcon>

export type AdminNavIconKey = keyof typeof ADMIN_NAV_ICONS

/**
 * Visual grouping only (sidebar section headings, icon colour on the
 * dashboard). Has no bearing on permissions or routing.
 */
export type AdminNavGroup = 'overview' | 'content' | 'marketing' | 'catalog' | 'sales' | 'system'

export const ADMIN_NAV_GROUPS: Record<AdminNavGroup, { label: string; tone: string }> = {
  overview: { label: 'Tổng quan', tone: 'gold' },
  content: { label: 'Nội dung website', tone: 'blue' },
  marketing: { label: 'Tiếp thị & khách hàng', tone: 'orange' },
  catalog: { label: 'Dịch vụ', tone: 'teal' },
  sales: { label: 'Kinh doanh', tone: 'violet' },
  system: { label: 'Hệ thống', tone: 'indigo' },
}

export type AdminNavItem = {
  label: string
  group: AdminNavGroup
  href: string
  icon: AdminNavIconKey
  /**
   * Permission key(s) required to see this item — `null` means visible to
   * any authenticated staff member (no permission implies a gate).
   * Matching ANY key in the array is enough (mirrors `requireAnyPermission`).
   * Menu visibility is UX only — every write action behind these pages
   * still calls `requirePermission()` server-side regardless of whether
   * the menu shows the entry (docs/backend/auth/02-auth-architecture.md §7).
   */
  permission: string | string[] | null
  /** No backing module yet (Product Core / CRM / generic Booking) — render as "Sắp triển khai" instead of a link. */
  comingSoon?: boolean
}

/**
 * Single source of truth for the Admin Shell sidebar — generated from
 * `actor.permissions` at render time (`app/admin/layout.tsx`), never
 * hardcoded per-role (brief requirement #4). See docs/backend/auth/
 * 03-rbac-matrix.md §"Áp dụng vào Admin Shell" for the permission
 * mapping this mirrors.
 */
export const ADMIN_NAV: AdminNavItem[] = [
  { label: 'Dashboard', group: 'overview', href: '/admin', icon: 'dashboard', permission: null },
  { label: 'Nội dung trang', group: 'content', href: '/admin/noi-dung', icon: 'pageContent', permission: 'cms.page.read' },
  { label: 'Website CMS', group: 'content', href: '/admin/cms', icon: 'cms', permission: 'cms.page.read' },
  { label: 'Tin tức', group: 'content', href: '/admin/tin-tuc', icon: 'news', permission: 'content.article.read' },
  { label: 'Media', group: 'content', href: '/admin/media', icon: 'media', permission: 'media.asset.read' },
  { label: 'Banner quảng cáo', group: 'marketing', href: '/admin/banner', icon: 'banners', permission: 'cms.banner.read' },
  { label: 'Đối tác', group: 'marketing', href: '/admin/doi-tac', icon: 'partners', permission: 'cms.partner.read' },
  { label: 'Ưu đãi', group: 'marketing', href: '/admin/uu-dai', icon: 'deals', permission: 'content.article.read' },
  { label: 'Popup / Thông báo', group: 'marketing', href: '/admin/cms/announcements', icon: 'announcements', permission: 'cms.announcement.update' },
  { label: 'Chia sẻ MXH', group: 'marketing', href: '/admin/chia-se', icon: 'shareKit', permission: ['share_kit.create', 'share_kit.approve'] },
  { label: 'Bình luận', group: 'marketing', href: '/admin/binh-luan', icon: 'comments', permission: 'comment.read' },
  { label: 'Hỏi đáp', group: 'marketing', href: '/admin/cms/faqs', icon: 'faqs', permission: 'cms.faq.update' },
  { label: 'Tour ghép', group: 'catalog', href: '/admin/tour-ghep', icon: 'groupTours', permission: 'group_tour.read' },
  { label: 'Nhập bằng AI', group: 'catalog', href: '/admin/nhap-ai', icon: 'aiImport', permission: ['ai_import.run', 'ai_import.approve'] },
  { label: 'Du thuyền & Khách sạn', group: 'catalog', href: '/admin/showroom', icon: 'showroom', permission: 'showroom.read' },
  { label: 'Danh mục visa', group: 'catalog', href: '/admin/cms/visa', icon: 'visa', permission: ['cms.page.update', 'cms.page.read'] },
  { label: 'Products', group: 'sales', href: '/admin/products', icon: 'products', permission: null, comingSoon: true },
  { label: 'Yêu cầu tư vấn', group: 'sales', href: '/admin/leads', icon: 'leads', permission: 'forms.submission.read' },
  { label: 'Hồ sơ khách hàng', group: 'sales', href: '/admin/khach-hang', icon: 'customers', permission: 'forms.submission.read' },
  { label: 'Nguồn khách', group: 'sales', href: '/admin/nguon-khach', icon: 'sourceReport', permission: 'forms.submission.read' },
  { label: 'Bookings', group: 'sales', href: '/admin/bookings', icon: 'bookings', permission: null, comingSoon: true },
  { label: 'Users', group: 'system', href: '/admin/users', icon: 'users', permission: 'user.manage' },
  { label: 'Roles & Permissions', group: 'system', href: '/admin/roles', icon: 'roles', permission: 'role.manage' },
  { label: 'Settings', group: 'system', href: '/admin/settings', icon: 'settings', permission: 'settings.website.read' },
  { label: 'Audit Logs', group: 'system', href: '/admin/audit-logs', icon: 'auditLogs', permission: 'audit.read' },
]

export function visibleNavItems(permissions: Set<string>): AdminNavItem[] {
  return ADMIN_NAV.filter((item) => {
    if (item.permission === null) return true
    const required = Array.isArray(item.permission) ? item.permission : [item.permission]
    return required.some((p) => permissions.has(p))
  })
}
