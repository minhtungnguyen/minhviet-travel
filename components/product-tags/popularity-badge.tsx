import { Eye, Flame, TicketCheck } from 'lucide-react'
import type { PublicProductTag } from '@/lib/product-tags/product-ref'
import { cn } from '@/lib/utils'

/**
 * Real-data tag on a product (migrations/0070): computed each night from
 * the web's own counts, shown only above the thresholds in Admin → Cài đặt
 * → Nhãn sản phẩm. Text comes from those settings (CMS rule); never a number.
 */
const STYLE: Record<PublicProductTag['tag'], { className: string; Icon: typeof Eye; note: string }> = {
  most_booked: { className: 'bg-[#BA873D] text-white', Icon: TicketCheck, note: 'theo số đơn khách đã chốt với Minh Việt' },
  most_interest: { className: 'bg-[#E8590C] text-white', Icon: Flame, note: 'theo số khách liên hệ hỏi giá trên web' },
  most_viewed: { className: 'bg-mv-journey-blue text-white', Icon: Eye, note: 'theo số khách xem trang trên web' },
}

export function PopularityBadge({ tag, className }: { tag: PublicProductTag; className?: string }) {
  const { className: tone, Icon, note } = STYLE[tag.tag]
  return (
    <span
      title={`${tag.label}: ${note}`}
      className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ring-1 ring-white/70', tone, className)}
    >
      <Icon className="size-3.5" aria-hidden />
      {tag.label}
    </span>
  )
}

/** One line under the product name on its detail page. */
export function PopularityNote({ tag, className, onDark = false }: { tag: PublicProductTag; className?: string; onDark?: boolean }) {
  const { note } = STYLE[tag.tag]
  return (
    <p className={cn('flex flex-wrap items-center gap-2 text-sm', onDark ? 'text-white/90' : 'text-mv-slate', className)}>
      <PopularityBadge tag={tag} />
      <span>Gần đây, {note}.</span>
    </p>
  )
}
