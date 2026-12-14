import { CheckCircle2, CircleAlert } from 'lucide-react'
import type { CompletenessItem } from '@/lib/group-tours/completeness'
import { cn } from '@/lib/utils'

/** "Đủ thông tin chưa?": reminder only, never blocks saving or publishing. */
export function CompletenessList({ items, note }: { items: CompletenessItem[]; note?: string }) {
  const missing = items.filter((i) => !i.ok)
  return (
    <div className={cn('rounded-xl border p-3 text-sm', missing.length ? 'border-amber-300 bg-amber-50/60' : 'border-emerald-200 bg-emerald-50/60')}>
      <p className="font-semibold text-foreground">
        Đủ thông tin chưa? {missing.length ? <span className="text-amber-800">Còn thiếu {missing.length} mục</span> : <span className="text-emerald-700">Đủ</span>}
      </p>
      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-1.5">
            {item.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />}
            <span className={item.ok ? 'text-foreground' : 'text-amber-900'}>
              {item.label}
              {item.hint && <span className="text-xs text-muted-foreground"> · {item.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}
