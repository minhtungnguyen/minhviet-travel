import { historyDetail, historyLabel } from '@/lib/admin/staff-labels'

type Item = { id: string; action: string; actorName: string; reason: string | null; success: boolean; createdAt: string }

export function StaffHistoryView({ items, roleNames }: { items: Item[]; roleNames: Map<string, string> }) {
  if (items.length === 0) {
    return <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Chưa có thay đổi nào được ghi lại.</p>
  }
  return (
    <ol className="space-y-0 rounded-xl border border-border bg-card">
      {items.map((h) => (
        <li key={h.id} className="flex flex-col gap-1 border-b border-border px-4 py-3 last:border-0 sm:flex-row sm:items-baseline sm:gap-4">
          <time className="w-40 shrink-0 text-xs text-muted-foreground">
            {new Date(h.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })}
          </time>
          <div className="min-w-0 text-sm">
            <span className="font-medium text-foreground">{historyLabel(h.action)}</span>
            {!h.success && <span className="ml-2 text-xs font-semibold text-destructive">(thất bại)</span>}
            <span className="text-muted-foreground"> · bởi {h.actorName}</span>
            {historyDetail(h.reason, roleNames) && <div className="text-xs text-muted-foreground">{historyDetail(h.reason, roleNames)}</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}
