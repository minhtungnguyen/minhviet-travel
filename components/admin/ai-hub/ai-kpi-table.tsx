import Link from 'next/link'
import type { KpiRow, KpiTable } from '@/lib/ai-hub/kpi'
import { cn } from '@/lib/utils'

const usd = (v: number) => `${v.toFixed(2)} USD`

type Cell = { label: string; value: string; hint?: string; tone?: 'warn' | 'bad' }

function cells(r: KpiRow): Cell[] {
  return [
    { label: 'Lượt chạy', value: String(r.runs), hint: r.cutAt ? `chỉ đọc ${r.cutAt} lượt mới nhất` : undefined },
    { label: 'Chi phí', value: usd(r.costUsd) },
    { label: 'Lỗi', value: String(r.failed), tone: r.failed ? 'bad' : undefined },
    { label: 'Đang chờ duyệt', value: String(r.waiting), hint: r.oldestWait && `lâu nhất ${r.oldestWait}`, tone: r.waiting ? 'warn' : undefined },
    { label: 'Kết quả được dùng', value: r.decided ? `${r.used}/${r.decided}` : 'Chưa có', hint: r.usedPercent === null ? undefined : `${r.usedPercent}%` },
    { label: 'Thời gian thường gặp', value: r.waited || 'Chưa có', hint: r.waited && r.waitedFor },
    { label: 'Chi phí mỗi kết quả', value: r.costPerResult === null ? 'Chưa có' : usd(r.costPerResult) },
  ]
}

const TONE = { warn: 'text-amber-700', bad: 'text-red-700' }

function Value({ cell }: { cell: Cell }) {
  return (
    <>
      <span className={cn('whitespace-nowrap font-semibold tabular-nums', cell.value === 'Chưa có' ? 'font-normal text-muted-foreground' : cell.tone ? TONE[cell.tone] : 'text-foreground')}>{cell.value}</span>
      {cell.hint && <span className="block text-xs text-muted-foreground">{cell.hint}</span>}
    </>
  )
}

/** One line per AI: a table on a computer, one card per AI on a phone. */
export function AiKpiTable({ kpi }: { kpi: KpiTable }) {
  if (kpi.rows.length === 0) return <p className="text-sm text-muted-foreground">Chưa có AI nào anh/chị được xem số liệu.</p>
  const { total } = kpi
  const heads = cells(kpi.rows[0]).map((c) => c.label)
  const totals = [String(total.runs), usd(total.costUsd), String(total.failed), String(total.waiting)]
  return (
    <>
      <table className="hidden w-full text-sm lg:table">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 text-left font-semibold">
              Trợ lý
            </th>
            {heads.map((h) => (
              <th key={h} scope="col" className="px-2 py-2 text-right align-bottom font-semibold last:pr-0">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {kpi.rows.map((r) => (
            <tr key={r.key} className="align-top">
              <th scope="row" className="py-3 pr-3 text-left font-semibold">
                <Link href={r.href} className="text-foreground hover:underline">
                  {r.name}
                </Link>
              </th>
              {cells(r).map((c) => (
                <td key={c.label} className="px-2 py-3 text-right last:pr-0">
                  <Value cell={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {kpi.rows.length > 1 && (
          <tfoot>
            <tr className="border-t-2 border-border font-bold text-foreground">
              <th scope="row" className="py-3 pr-3 text-left">
                Cộng
              </th>
              {totals.map((t, i) => (
                <td key={heads[i]} className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                  {t}
                </td>
              ))}
              <td colSpan={heads.length - totals.length} />
            </tr>
          </tfoot>
        )}
      </table>

      <div className="space-y-3 lg:hidden">
        {kpi.rows.map((r) => (
          <div key={r.key} className="rounded-lg border border-border p-3">
            <Link href={r.href} className="text-sm font-semibold text-foreground hover:underline">
              {r.name}
            </Link>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-4">
              {cells(r).map((c) => (
                <div key={c.label}>
                  <dt className="text-xs text-muted-foreground">{c.label}</dt>
                  <dd>
                    <Value cell={c} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
        {kpi.rows.length > 1 && (
          <p className="text-sm font-semibold text-foreground">
            Cộng: {totals[0]} lượt chạy, {totals[1]}, {totals[2]} lỗi, {totals[3]} chờ duyệt.
          </p>
        )}
      </div>

      <details className="mt-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-semibold text-mv-journey-blue">Cách tính</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Kết quả được dùng: số bản AI soạn đã nhập, đã đăng hoặc đã gửi khách, trên tổng số bản đã có người quyết định. Lượt không tìm thấy tin mới không tính. Dưới 5 bản thì chưa ghi phần trăm.</li>
          <li>Tin trả lời khách quá 48 giờ không bấm “đã gửi” được tính là không dùng. Câu đánh dấu “câu thử” không tính vào kết quả, chỉ tính chi phí.</li>
          <li>Thời gian thường gặp là số đứng giữa: một nửa số lượt nhanh hơn, một nửa chậm hơn.</li>
          <li>Chi phí mỗi kết quả gồm cả tiền của lượt lỗi và lượt không ra bài, chia cho số bản AI soạn được.</li>
          <li>Đang chờ duyệt đếm mọi việc còn chờ, kể cả việc cũ hơn {kpi.days} ngày.</li>
        </ul>
      </details>
    </>
  )
}
