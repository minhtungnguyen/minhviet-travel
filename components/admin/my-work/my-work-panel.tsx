import Link from 'next/link'
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, Clock, FileCheck2, FilePen, Inbox, Send, Sparkles, UserPlus, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MyWorkGroup, MyWorkGroupKey } from '@/lib/my-work/my-work'

const ICON: Record<MyWorkGroupKey, typeof Inbox> = {
  review: FileCheck2,
  publish: Send,
  returned: FilePen,
  ai_import: Sparkles,
  promises: ClipboardCheck,
  leads_due: Users,
  leads_new: UserPlus,
  leads_unassigned: Inbox,
}

const vnTime = (iso: string) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(new Date(iso))

/** "Việc của tôi" on the Admin home page. Server component: plain links, no client state. */
export function MyWorkPanel({ groups }: { groups: MyWorkGroup[] }) {
  const total = groups.reduce((n, g) => n + g.total, 0)
  const overdue = groups.reduce((n, g) => n + g.overdue, 0)

  return (
    <section aria-labelledby="viec-cua-toi" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="viec-cua-toi" className="font-display text-xl font-bold text-foreground">
            Việc của tôi
          </h2>
          <p className="text-sm text-muted-foreground">
            {total === 0 ? 'Không có việc nào đang chờ bạn.' : `${total} việc đang chờ bạn${overdue ? `, ${overdue} việc quá hạn` : ''}.`}
          </p>
        </div>
        {overdue > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-red-700 ring-1 ring-red-200">
            <AlertTriangle className="size-4" /> {overdue} quá hạn
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="size-5 shrink-0" /> Bạn đã xử lý hết việc. Việc mới sẽ hiện ở đây khi có người gửi duyệt, giao khách hoặc đến hạn.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => {
            const Icon = ICON[g.key]
            return (
              <article key={g.key} className={cn('flex flex-col rounded-xl border bg-card p-4 shadow-sm', g.overdue ? 'border-red-200' : 'border-border')}>
                <header className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Icon className="size-4 text-primary" /> {g.label}
                  </h3>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', g.overdue ? 'bg-red-600 text-white' : 'bg-primary/10 text-primary')}>{g.total}</span>
                </header>
                <ul className="mt-3 flex-1 divide-y divide-border">
                  {g.items.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="block py-2 hover:bg-muted/40">
                        <p className="line-clamp-1 text-sm font-medium text-foreground">{item.title}</p>
                        {item.note && <p className="line-clamp-2 text-xs text-muted-foreground">{item.note}</p>}
                        {item.dueAt && (
                          <p className={cn('mt-0.5 inline-flex items-center gap-1 text-xs', item.overdue ? 'font-semibold text-red-600' : 'text-muted-foreground')}>
                            <Clock className="size-3" /> {item.overdue ? 'Quá hạn từ' : 'Hạn'} {vnTime(item.dueAt)}
                          </p>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
                {g.total > g.items.length && (
                  <Link href={g.href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue hover:underline">
                    Xem tất cả {g.total} <ArrowRight className="size-3.5" />
                  </Link>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
