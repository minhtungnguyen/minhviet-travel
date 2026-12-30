import type { LucideIcon } from 'lucide-react'
import { AI_HUB_PERMISSIONS } from '@/lib/ai-hub/registry'
import { TRASH_PATH, TRASH_PERMISSIONS } from '@/lib/trash/kinds'
import {
  LayoutDashboard,
  Building2,
  PencilRuler,
  FileText,
  Image as ImageIcon,
  Package,
  Users,
  CalendarClock,
  CalendarDays,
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
  Flame,
  Share2,
  Sparkles,
  ReceiptText,
  HeartHandshake,
  ListChecks,
  Workflow,
  FileSignature,
  Bus,
  Route,
  School,
  Truck,
  Mail,
  BrainCircuit,
  Library,
  Bot,
  Headset,
  Clapperboard,
  PlugZap,
  TicketsPlane,
  Globe2,
  Trash2,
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
  productPopularity: Flame,
  customers: Building2,
  shareKit: Share2,
  marketingCalendar: CalendarDays,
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
  combos: TicketsPlane,
  customTours: Route,
  studentTours: School,
  aiImport: Sparkles,
  visa: Stamp,
  news: Newspaper,
  comments: MessagesSquare,
  quotes: ReceiptText,
  aftercare: HeartHandshake,
  tasks: ListChecks,
  workflows: Workflow,
  templates: FileSignature,
  tourOps: Bus,
  suppliers: Truck,
  campaigns: Mail,
  aiHub: BrainCircuit,
  knowledge: Library,
  aiSale: Bot,
  aiCare: Headset,
  aiMedia: Clapperboard,
  integrations: PlugZap,
  countries: Globe2,
  trash: Trash2,
} satisfies Record<string, LucideIcon>

export type AdminNavIconKey = keyof typeof ADMIN_NAV_ICONS

/**
 * Visual grouping only (sidebar section headings, icon colour on the
 * dashboard). Has no bearing on permissions or routing. Where a new screen
 * belongs: see /mnt/project-files/thiet-ke-tong-the-ai-hub/ (owner-approved
 * 13/12/2026) — e.g. rule-based workflow goes to `operations`, anything
 * that governs AI itself goes to `aiHub`, AI buttons inside a business
 * form stay in that form and reuse the shared AI flow.
 */
export type AdminNavGroup = 'overview' | 'sales' | 'operations' | 'catalog' | 'content' | 'marketing' | 'aiHub' | 'system'

/** Sidebar order. `visibleNavItems` sorts by this, so headings never repeat. */
export const ADMIN_NAV_GROUP_ORDER: AdminNavGroup[] = ['overview', 'sales', 'operations', 'catalog', 'content', 'marketing', 'aiHub', 'system']

export const ADMIN_NAV_GROUPS: Record<AdminNavGroup, { label: string; tone: string }> = {
  overview: { label: 'Tổng quan', tone: 'gold' },
  sales: { label: 'Kinh doanh & CSKH', tone: 'violet' },
  operations: { label: 'Vận hành', tone: 'emerald' },
  catalog: { label: 'Dịch vụ', tone: 'teal' },
  content: { label: 'Nội dung website', tone: 'blue' },
  marketing: { label: 'Tiếp thị', tone: 'orange' },
  aiHub: { label: 'AI Hub', tone: 'fuchsia' },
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
  /**
   * Planned module with no screen yet: rendered as "Sắp có" (never a link)
   * and shown ONLY to whoever holds `ROADMAP_PERMISSION` (SUPER_ADMIN), so
   * staff never see signs pointing at empty rooms (owner decision 13/12/2026).
   */
  comingSoon?: boolean
}

/** Only SUPER_ADMIN holds `role.manage` on production (policies/0019). */
export const ROADMAP_PERMISSION = 'role.manage'

/**
 * Single source of truth for the Admin Shell sidebar — generated from
 * `actor.permissions` at render time (`app/admin/layout.tsx`), never
 * hardcoded per-role (brief requirement #4). See docs/backend/auth/
 * 03-rbac-matrix.md §"Áp dụng vào Admin Shell" for the permission
 * mapping this mirrors.
 */
export const ADMIN_NAV: AdminNavItem[] = [
  { label: 'Dashboard', group: 'overview', href: '/admin', icon: 'dashboard', permission: null },

  { label: 'Yêu cầu tư vấn', group: 'sales', href: '/admin/leads', icon: 'leads', permission: 'forms.submission.read' },
  { label: 'Hồ sơ khách hàng', group: 'sales', href: '/admin/khach-hang', icon: 'customers', permission: 'forms.submission.read' },
  { label: 'Nguồn khách', group: 'sales', href: '/admin/nguon-khach', icon: 'sourceReport', permission: 'forms.submission.read' },
  { label: 'Sản phẩm được quan tâm', group: 'sales', href: '/admin/san-pham-quan-tam', icon: 'productPopularity', permission: 'forms.submission.read' },
  { label: 'Báo giá', group: 'sales', href: '/admin/bao-gia', icon: 'quotes', permission: null, comingSoon: true },
  { label: 'Booking', group: 'sales', href: '/admin/bookings', icon: 'bookings', permission: null, comingSoon: true },
  { label: 'Chăm sóc khách', group: 'sales', href: '/admin/cham-soc', icon: 'aftercare', permission: null, comingSoon: true },

  { label: 'Lời hứa & việc cần làm', group: 'operations', href: '/admin/viec', icon: 'tasks', permission: 'forms.submission.read' },
  { label: 'Quy trình mẫu', group: 'operations', href: '/admin/quy-trinh', icon: 'workflows', permission: null, comingSoon: true },
  { label: 'Mẫu văn bản', group: 'operations', href: '/admin/mau-van-ban', icon: 'templates', permission: null, comingSoon: true },
  { label: 'Điều hành đoàn', group: 'operations', href: '/admin/dieu-hanh', icon: 'tourOps', permission: null, comingSoon: true },
  { label: 'Nhà cung cấp', group: 'operations', href: '/admin/nha-cung-cap', icon: 'suppliers', permission: ['supplier.read', 'supplier.manage', 'supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage'] },

  { label: 'Tour ghép', group: 'catalog', href: '/admin/tour-ghep', icon: 'groupTours', permission: 'group_tour.read' },
  { label: 'Combo du lịch', group: 'catalog', href: '/admin/combo', icon: 'combos', permission: 'combo.read' },
  { label: 'Tour đoàn thiết kế riêng', group: 'catalog', href: '/admin/tour-doan', icon: 'customTours', permission: 'cms.page.read' },
  { label: 'Tour học sinh, sinh viên', group: 'catalog', href: '/admin/tour-hoc-sinh', icon: 'studentTours', permission: 'cms.page.read' },
  { label: 'Du thuyền & Khách sạn', group: 'catalog', href: '/admin/showroom', icon: 'showroom', permission: 'showroom.read' },
  { label: 'Danh mục visa', group: 'catalog', href: '/admin/cms/visa', icon: 'visa', permission: 'cms.page.update' },
  { label: 'Dịch vụ khác', group: 'catalog', href: '/admin/products', icon: 'products', permission: null, comingSoon: true },

  { label: 'Nội dung trang', group: 'content', href: '/admin/noi-dung', icon: 'pageContent', permission: 'cms.page.read' },
  { label: 'Website CMS', group: 'content', href: '/admin/cms', icon: 'cms', permission: 'cms.page.read' },
  { label: 'Tin tức', group: 'content', href: '/admin/tin-tuc', icon: 'news', permission: 'content.article.read' },
  { label: 'Hỏi đáp', group: 'content', href: '/admin/cms/faqs', icon: 'faqs', permission: 'cms.faq.update' },
  { label: 'Media', group: 'content', href: '/admin/media', icon: 'media', permission: 'media.asset.read' },

  { label: 'Banner quảng cáo', group: 'marketing', href: '/admin/banner', icon: 'banners', permission: 'cms.banner.read' },
  { label: 'Popup / Thông báo', group: 'marketing', href: '/admin/cms/announcements', icon: 'announcements', permission: 'cms.announcement.update' },
  { label: 'Ưu đãi', group: 'marketing', href: '/admin/uu-dai', icon: 'deals', permission: 'content.article.read' },
  { label: 'Đối tác', group: 'marketing', href: '/admin/doi-tac', icon: 'partners', permission: 'cms.partner.read' },
  { label: 'Lịch đăng', group: 'marketing', href: '/admin/lich-dang', icon: 'marketingCalendar', permission: ['content.article.read', 'share_kit.create', 'share_kit.approve'] },
  { label: 'Chia sẻ MXH', group: 'marketing', href: '/admin/chia-se', icon: 'shareKit', permission: ['share_kit.create', 'share_kit.approve'] },
  { label: 'Bình luận', group: 'marketing', href: '/admin/binh-luan', icon: 'comments', permission: 'comment.read' },
  { label: 'Email marketing', group: 'marketing', href: '/admin/chien-dich', icon: 'campaigns', permission: null, comingSoon: true },

  { label: 'Tổng quan', group: 'aiHub', href: '/admin/ai-hub', icon: 'aiHub', permission: AI_HUB_PERMISSIONS },
  { label: 'Nhập bằng AI', group: 'aiHub', href: '/admin/nhap-ai', icon: 'aiImport', permission: ['ai_import.run', 'ai_import.approve'] },
  { label: 'Kho tri thức', group: 'aiHub', href: '/admin/ai-hub/tri-thuc', icon: 'knowledge', permission: null, comingSoon: true },
  { label: 'Trợ lý bán hàng', group: 'aiHub', href: '/admin/ai-hub/ban-hang', icon: 'aiSale', permission: 'sales_assistant.run' },
  { label: 'Trợ lý CSKH', group: 'aiHub', href: '/admin/ai-hub/care', icon: 'aiCare', permission: null, comingSoon: true },
  { label: 'Trợ lý truyền thông', group: 'aiHub', href: '/admin/ai-hub/truyen-thong', icon: 'aiMedia', permission: ['ai_marketing.run', 'ai_marketing.manage'] },

  { label: 'Nhân viên', group: 'system', href: '/admin/users', icon: 'users', permission: 'user.manage' },
  { label: 'Roles & Permissions', group: 'system', href: '/admin/roles', icon: 'roles', permission: 'role.manage' },
  { label: 'Danh mục nước', group: 'system', href: '/admin/danh-muc-nuoc', icon: 'countries', permission: 'master_data.manage' },
  { label: 'Thùng rác', group: 'system', href: TRASH_PATH, icon: 'trash', permission: TRASH_PERMISSIONS },
  { label: 'Settings', group: 'system', href: '/admin/settings', icon: 'settings', permission: 'settings.website.read' },
  { label: 'Audit Logs', group: 'system', href: '/admin/audit-logs', icon: 'auditLogs', permission: 'audit.read' },
  { label: 'Tích hợp', group: 'system', href: '/admin/tich-hop', icon: 'integrations', permission: null, comingSoon: true },
]

function holdsAny(permissions: Set<string>, permission: string | string[] | null) {
  if (permission === null) return true
  const required = Array.isArray(permission) ? permission : [permission]
  return required.some((p) => permissions.has(p))
}

/** Items this person may see, in sidebar order (grouped, stable within a group). */
export function visibleNavItems(permissions: Set<string>): AdminNavItem[] {
  const rank = (g: AdminNavGroup) => ADMIN_NAV_GROUP_ORDER.indexOf(g)
  return ADMIN_NAV.filter((item) => {
    if (item.comingSoon && !permissions.has(ROADMAP_PERMISSION)) return false
    return holdsAny(permissions, item.permission)
  })
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item.group) - rank(b.item.group) || a.i - b.i)
    .map(({ item }) => item)
}

/**
 * The one menu entry that owns `pathname`: the LONGEST matching href, so
 * /admin/cms/faqs highlights "Hỏi đáp" only, not "Website CMS" as well.
 */
export function activeNavHref(pathname: string, items: AdminNavItem[]): string | null {
  let best: string | null = null
  for (const item of items) {
    if (item.comingSoon) continue
    const match = item.href === '/admin' ? pathname === '/admin' : pathname === item.href || pathname.startsWith(`${item.href}/`)
    if (match && (best === null || item.href.length > best.length)) best = item.href
  }
  return best
}
