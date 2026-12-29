import type { TrashRow } from '@/lib/trash/kinds'
import { RestoreButton } from '@/components/admin/trash/restore-button'

const dateFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export type TrashTableRow = TrashRow & { kindLabel: string; noun: string; by: string }

const Kind = ({ label }: { label: string }) => <span className="whitespace-nowrap rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-foreground">{label}</span>

/** Deleted items: a table on a computer, cards on a phone. */
export function TrashTable({ rows, empty }: { rows: TrashTableRow[]; empty: string }) {
  if (rows.length === 0) return <p className="rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
            <tr>
              {['Mục đã xóa', 'Loại', 'Xóa lúc', 'Người xóa'].map((h) => (
                <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">{h}</th>
              ))}
              <th className="px-4 py-2.5"><span className="sr-only">Khôi phục</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.kind}-${r.id}`} className="border-t border-border">
                <td className="px-4 py-3">
                  <span className="line-clamp-2 font-medium text-foreground">{r.title}</span>
                  <span className="block break-all text-xs text-muted-foreground">{r.detail}</span>
                </td>
                <td className="px-4 py-3"><Kind label={r.kindLabel} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{dateFmt.format(new Date(r.deletedAt))}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{r.by}</td>
                <td className="px-4 py-3 text-right"><RestoreButton kind={r.kind} id={r.id} name={r.title} noun={r.noun} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2.5 md:hidden">
        {rows.map((r) => (
          <li key={`${r.kind}-${r.id}`} className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm">
            <Kind label={r.kindLabel} />
            <p className="line-clamp-3 font-semibold leading-snug text-foreground">{r.title}</p>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {r.by} · {dateFmt.format(new Date(r.deletedAt))}
              </p>
              <RestoreButton kind={r.kind} id={r.id} name={r.title} noun={r.noun} />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
