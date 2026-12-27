import type { AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { resolvePickups } from '@/lib/ai-import/group-tours/pickups'
import { adultPriceAt } from '@/lib/group-tour-pickups/price-check'
import { CONTACT_TEXT, PICKUP_KIND_LABELS, pickupPriceText, pickupTimeText } from '@/lib/group-tour-pickups/schema'

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`

/** Pickup points of one AI draft, as the website will show them, next to the sentences they came from. */
export function TourPickups({ source, sellPrice, onFind }: { source: AiTour; sellPrice?: number | null; onFind: (q: string) => void }) {
  const points = resolvePickups(source)
  if (!points.length) return <p className="rounded-lg bg-secondary/50 p-3 text-sm"><b>Điểm đón:</b> file không ghi. Thêm ở “Sửa bản nháp” hoặc bổ sung sau trong trang tour.</p>
  return (
    <div className="space-y-1" data-testid="tour-pickups">
      <p className="text-sm font-bold">Điểm đón khách</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="py-2 pr-3">Đón tại</th>
              <th className="py-2 pr-3">Giờ đón</th>
              <th className="py-2 pr-3">So với giá tour</th>
              <th className="py-2 pr-3">Giá người lớn</th>
              <th className="py-2">Câu trích từ file</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {points.map((p) => {
              const ai = source.pickups![p.source]
              const pays = sellPrice ? adultPriceAt(sellPrice, p) : undefined
              const quotes = [...new Set([ai.quote, ai.priceQuote])].filter((q): q is string => Boolean(q))
              return (
                <tr key={p.source} className="align-top">
                  <td className="py-2 pr-3">
                    <span className="font-semibold">{p.area || 'Chưa có khu vực'}</span>
                    {p.routeLabel && <span className="text-xs text-muted-foreground"> · {p.routeLabel}</span>}
                    <span className="block text-xs text-muted-foreground">{p.place ?? PICKUP_KIND_LABELS[p.kind]}</span>
                  </td>
                  <td className="py-2 pr-3">{pickupTimeText(p)}</td>
                  <td className="py-2 pr-3">
                    {pickupPriceText(p)}
                    {p.amountChild !== undefined && <span className="block text-xs text-muted-foreground">Trẻ em {vnd(p.amountChild)}</span>}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 font-semibold">{pays !== undefined ? vnd(pays) : p.adjustUnit === 'PER_GROUP' && sellPrice ? `${vnd(sellPrice)} + phụ thu nhóm` : CONTACT_TEXT}</td>
                  <td className="py-2 text-xs text-muted-foreground">
                    {quotes.map((q) => (
                      <button key={q} type="button" onClick={() => onFind(q)} className="block text-left hover:text-mv-journey-blue hover:underline">
                        “{q}”
                      </button>
                    ))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
