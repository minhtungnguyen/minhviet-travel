import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight, Clock, ShieldCheck } from 'lucide-react'
import { getCurrentApplicationUser } from '@/shared/auth/session'
import { ADMIN_NAV_GROUPS, ADMIN_NAV_ICONS, visibleNavItems, type AdminNavGroup, type AdminNavItem } from '@/lib/admin/nav-config'
import { groupTone } from '@/lib/admin/nav-tones'
import { MyWorkPanel } from '@/components/admin/my-work/my-work-panel'
import { loadMyWork } from '@/lib/my-work/load-my-work'

export const metadata: Metadata = { title: 'Dashboard | Minh Việt Travel Admin' }

export default async function AdminDashboardPage() {
  const { actor, profile } = await getCurrentApplicationUser()
  const myWork = await loadMyWork(actor)
  const quickLinks = visibleNavItems(actor.permissions).filter((item) => item.href !== '/admin' && !item.comingSoon)

  // Same order as the sidebar; one block per section that has at least one link.
  const sections: { group: AdminNavGroup; items: AdminNavItem[] }[] = []
  for (const item of quickLinks) {
    const last = sections[sections.length - 1]
    if (last?.group === item.group) last.items.push(item)
    else sections.push({ group: item.group, items: [item] })
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#173f8a] via-[#1e4fa8] to-[#1677d2] px-6 py-7 text-white shadow-lg shadow-[#1e4fa8]/20 sm:px-8">
        <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-[#25a9e0]/30 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 right-32 size-48 rounded-full bg-[#e1bc6e]/25 blur-2xl" />
        <p className="relative text-xs font-bold uppercase tracking-[0.18em] text-[#f1d596]">Bảng điều khiển</p>
        <h1 className="relative mt-1.5 font-display text-2xl font-bold sm:text-3xl">Xin chào, {profile.display_name}</h1>
        <div className="relative mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-semibold ring-1 ring-white/25">
            <ShieldCheck className="size-4 text-[#f1d596]" />
            {actor.roles.join(', ') || 'Chưa gán vai trò'}
          </span>
          {profile.last_login_at && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-white/90">
              <Clock className="size-4" />
              Đăng nhập gần nhất: {new Date(profile.last_login_at).toLocaleString('vi-VN')}
            </span>
          )}
        </div>
      </section>

      <MyWorkPanel groups={myWork} />

      <div>
        <h2 className="mb-4 font-display text-lg font-bold text-slate-900">Truy cập nhanh</h2>
        {sections.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-white p-6 text-sm text-slate-600">
            Tài khoản của bạn chưa được cấp quyền vào mục nào ngoài Dashboard.
          </p>
        ) : (
          <div className="space-y-6">
            {sections.map(({ group, items }) => {
              const tone = groupTone(group)
              return (
                <div key={group}>
                  <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-600">
                    <span className={`size-2 rounded-full ${tone.dot}`} />
                    {ADMIN_NAV_GROUPS[group].label}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((item) => {
                      const Icon = ADMIN_NAV_ICONS[item.icon]
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`group flex items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${tone.hoverBorder}`}
                        >
                          <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone.tile}`}>
                            <Icon className="size-5.5" />
                          </span>
                          <span className="font-semibold text-slate-900">{item.label}</span>
                          <ArrowRight className="ml-auto size-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-[#1e4fa8]" />
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
