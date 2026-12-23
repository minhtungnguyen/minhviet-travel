import Link from 'next/link'
import type { SalesRequest } from '@/app/admin/ai-hub/ban-hang/load'
import type { WorkerSpend } from '@/lib/ai-hub/control-room'
import { medianReplyMinutes, waitText } from '@/lib/sales-assistant/reply-time'
import { cn } from '@/lib/utils'

const when = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).replace('-', '/')

function state(r: SalesRequest): { label: string; tone: string } {
  if (r.sentAt) return { label: `Đã gửi sau ${waitText((Date.parse(r.sentAt) - Date.parse(r.receivedAt)) / 60_000)}`, tone: 'bg-emerald-100 text-emerald-900' }
  if (r.rating === 'bad') return { label: 'Đã bỏ', tone: 'bg-slate-100 text-slate-700' }
  return r.suggestion ? { label: 'Chờ gửi khách', tone: 'bg-amber-100 text-amber-900' } : { label: 'Đang làm dở', tone: 'bg-slate-100 text-slate-700' }
}

export function SalesRequestList({ requests, spend }: { requests: SalesRequest[]; spend: WorkerSpend }) {
  const median = medianReplyMinutes(requests)
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-lg font-bold text-foreground">Câu hỏi gần đây</h2>
        <p className="text-xs text-muted-foreground">
          {median !== null && `Thường trả lời sau ${waitText(median)}. `}Tháng này {spend.spentUsd.toFixed(2)} / {spend.capUsd} USD.
        </p>
      </div>
      {requests.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Chưa có câu hỏi nào. Dán tin đầu tiên của khách ở ô phía trên.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {requests.map((r) => {
            const s = state(r)
            return (
              <li key={r.id}>
                <Link href={`/admin/ai-hub/ban-hang?id=${r.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg px-2 py-2.5 text-sm hover:bg-secondary">
                  <span className="min-w-0 flex-1 basis-60 truncate text-foreground">{r.need?.summary || r.customerText}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className={cn('rounded-full px-2 py-0.5 font-semibold', s.tone)}>{s.label}</span>
                    {when(r.createdAt)}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
