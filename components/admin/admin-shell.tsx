'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X, ChevronRight, ShieldCheck } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Logo } from '@/components/mv/logo'
import { AdminNotice } from '@/components/admin/admin-notice'
import { LogoutButton } from '@/components/admin/logout-button'
import { ADMIN_NAV_GROUPS, ADMIN_NAV_ICONS, activeNavHref, type AdminNavItem } from '@/lib/admin/nav-config'
import { groupTone } from '@/lib/admin/nav-tones'

function NavLink({ item, active, onClick }: { item: AdminNavItem; active: boolean; onClick?: () => void }) {
  const Icon = ADMIN_NAV_ICONS[item.icon]
  const tone = groupTone(item.group)
  if (item.comingSoon) {
    return (
      <span className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/60" title="Đã có chỗ trong sơ đồ, chưa xây. Chỉ quản trị hệ thống thấy mục này.">
        <Icon className="size-4.5 shrink-0 text-white/45" />
        <span className="min-w-0 truncate" title={item.label}>{item.label}</span>
        <span className="ml-auto shrink-0 whitespace-nowrap rounded-full border border-[#e1bc6e]/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#e1bc6e]">
          Sắp có
        </span>
      </span>
    )
  }
  return (
    // prefetch={false}: 30-50 menu links would each run the /admin gate on every page view.
    <Link
      href={item.href}
      prefetch={false}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        active
          ? 'bg-white font-semibold text-[#173f8a] shadow-md shadow-black/20 before:absolute before:inset-y-1.5 before:-left-3 before:w-1 before:rounded-r-full before:bg-[#e1bc6e]'
          : 'text-white/90 hover:bg-white/10 hover:text-white',
      )}
    >
      <Icon className={cn('size-4.5 shrink-0', active ? tone.active : tone.onDark)} />
      {item.label}
    </Link>
  )
}

function SidebarContent({ navItems, pathname, onNavigate }: { navItems: AdminNavItem[]; pathname: string; onNavigate?: () => void }) {
  const activeHref = activeNavHref(pathname, navItems)
  return (
    <>
      <div className="flex h-16 items-center border-b border-white/10 px-4">
        <Link href="/admin" prefetch={false} className="flex items-center gap-2" onClick={onNavigate}>
          <Logo height={30} onDark />
        </Link>
      </div>
      <nav className="admin-sidebar-scroll flex-1 overflow-y-auto px-3 pb-4">
        {navItems.map((item, i) => {
          const showHeading = item.group !== 'overview' && item.group !== navItems[i - 1]?.group
          return (
            <div key={`${item.group}:${item.href}`}>
              {showHeading && (
                <p className="mt-5 mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#e1bc6e]">
                  {ADMIN_NAV_GROUPS[item.group].label}
                </p>
              )}
              <div className={cn(i === 0 && 'mt-3', 'mb-0.5')}>
                <NavLink
                  item={item}
                  active={item.href === activeHref}
                  onClick={onNavigate}
                />
              </div>
            </div>
          )
        })}
      </nav>
      <div className="border-t border-white/10 p-3 text-center text-[11px] text-white/55">
        Minh Việt Travel Operating System
      </div>
    </>
  )
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || 'A'
}

export function AdminShell({
  navItems,
  displayName,
  roles,
  children,
}: {
  navItems: AdminNavItem[]
  displayName: string
  roles: string[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const activeHref = activeNavHref(pathname, navItems)
  const breadcrumbLabel = activeHref && activeHref !== '/admin' ? navItems.find((item) => item.href === activeHref)?.label : undefined

  return (
    <div className="admin-theme min-h-screen bg-[#f2f6fc]">
      <AdminNotice />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-gradient-to-b from-[#0d2a5e] via-[#143c85] to-[#0f3070] text-white shadow-xl lg:flex">
        <SidebarContent navItems={navItems} pathname={pathname} />
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-[#071d3a]/60 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-gradient-to-b from-[#0d2a5e] via-[#143c85] to-[#0f3070] text-white shadow-2xl">
            <div className="absolute top-4 right-3 z-10">
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Đóng menu" className="rounded-md p-1 text-white/80 hover:bg-white/10 hover:text-white">
                <X className="size-5" />
              </button>
            </div>
            <SidebarContent navItems={navItems} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border bg-white/95 px-4 shadow-sm backdrop-blur sm:px-6">
          <div aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#25a9e0] via-[#1e4fa8] to-[#e1bc6e]" />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Mở menu"
            className="rounded-md p-1 text-[#173f8a] hover:bg-secondary lg:hidden"
          >
            <Menu className="size-6" />
          </button>

          <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm text-slate-600 sm:flex">
            <Link href="/admin" prefetch={false} className="font-medium hover:text-[#1e4fa8]">
              Admin
            </Link>
            {breadcrumbLabel && (
              <>
                <ChevronRight className="size-3.5 text-slate-400" />
                <span className="font-semibold text-[#173f8a]">{breadcrumbLabel}</span>
              </>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-slate-900">{displayName}</p>
                <p className="mt-0.5 inline-block rounded-full bg-[#fbf3e2] px-2 py-px text-[10px] font-bold tracking-wide text-[#94691f]">
                  {roles.join(', ') || 'Chưa gán vai trò'}
                </p>
              </div>
              <span
                aria-hidden
                className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-[#25a9e0] to-[#1e4fa8] text-xs font-bold text-white ring-2 ring-[#e1bc6e]/70"
              >
                {initials(displayName)}
              </span>
            </div>
            <Link
              href="/admin/bao-mat"
              prefetch={false}
              title="Bảo mật tài khoản: xác thực 2 lớp"
              aria-label="Bảo mật tài khoản"
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-[#1e4fa8]/40 hover:bg-secondary hover:text-[#1e4fa8]"
            >
              <ShieldCheck className="size-4" />
              <span className="hidden md:inline">Bảo mật</span>
            </Link>
            <LogoutButton className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50" />
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
