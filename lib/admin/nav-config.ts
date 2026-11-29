import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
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
} from 'lucide-react'

/**
 * Icons are referenced by key, not by component: `app/admin/layout.tsx`
 * (a Server Component) passes nav items into `AdminShell` (a Client
 * Component), and React Server Components can only serialize plain data
 * across that boundary. A Lucide component in the props throws at render
 * time, which took `/admin` down with a server error after login.
 */
export const ADMIN_NAV_ICONS = {
  dashboard: LayoutDashboard,
  cms: FileText,
  media: ImageIcon,
  announcements: Megaphone,
  products: Package,
  leads: Users,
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
  visa: Stamp,
  news: Newspaper,
} satisfies Record<string, LucideIcon>

export type AdminNavIconKey = keyof typeof ADMIN_NAV_ICONS

export type AdminNavItem = {
  label: string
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
  { label: 'Dashboard', href: '/admin', icon: 'dashboard', permission: null },
  { label: 'Nội dung trang', href: '/admin/noi-dung', icon: 'pageContent', permission: 'cms.page.read' },
  { label: 'Website CMS', href: '/admin/cms', icon: 'cms', permission: 'cms.page.read' },
  { label: 'Tin tức', href: '/admin/tin-tuc', icon: 'news', permission: 'content.article.read' },
  { label: 'Media', href: '/admin/media', icon: 'media', permission: 'media.asset.read' },
  { label: 'Banner quảng cáo', href: '/admin/banner', icon: 'banners', permission: 'cms.banner.read' },
  { label: 'Ưu đãi', href: '/admin/uu-dai', icon: 'deals', permission: 'content.article.read' },
  { label: 'Popup / Thông báo', href: '/admin/cms/announcements', icon: 'announcements', permission: 'cms.announcement.update' },
  { label: 'Hỏi đáp', href: '/admin/cms/faqs', icon: 'faqs', permission: 'cms.faq.update' },
  { label: 'Du thuyền & Khách sạn', href: '/admin/showroom', icon: 'showroom', permission: 'showroom.read' },
  { label: 'Danh mục visa', href: '/admin/cms/visa', icon: 'visa', permission: ['cms.page.update', 'cms.page.read'] },
  { label: 'Products', href: '/admin/products', icon: 'products', permission: null, comingSoon: true },
  { label: 'Leads', href: '/admin/leads', icon: 'leads', permission: null, comingSoon: true },
  { label: 'Bookings', href: '/admin/bookings', icon: 'bookings', permission: null, comingSoon: true },
  { label: 'Users', href: '/admin/users', icon: 'users', permission: 'user.manage' },
  { label: 'Roles & Permissions', href: '/admin/roles', icon: 'roles', permission: 'role.manage' },
  { label: 'Settings', href: '/admin/settings', icon: 'settings', permission: 'settings.website.read' },
  { label: 'Audit Logs', href: '/admin/audit-logs', icon: 'auditLogs', permission: 'audit.read' },
]

export function visibleNavItems(permissions: Set<string>): AdminNavItem[] {
  return ADMIN_NAV.filter((item) => {
    if (item.permission === null) return true
    const required = Array.isArray(item.permission) ? item.permission : [item.permission]
    return required.some((p) => permissions.has(p))
  })
}
