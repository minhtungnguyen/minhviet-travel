import { Gift, Music2, Sparkles, UtensilsCrossed } from 'lucide-react'
import type { GiftKind, TourGift } from '@/modules/group-tours/schemas/group-tour.schema'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'

const KIND_ICON: Record<GiftKind, typeof Gift> = { MEAL: UtensilsCrossed, SHOW: Music2, EXPERIENCE: Sparkles, OTHER: Gift }

/**
 * Khối "Quà tặng đặc biệt" trên trang chi tiết tour ghép (owner 14/12/2026).
 * Quà của từng tour sửa trong Admin → Tour ghép; tiêu đề, dòng ghi chú và tên
 * loại quà sửa trong Admin → Nội dung trang (mục "Quà tặng đặc biệt").
 */
export function TourGifts({ gifts, labels }: { gifts: TourGift[]; labels: GroupTourPageContent['gifts'] }) {
  return (
    <section
      id="qua-tang"
      className="relative scroll-mt-28 overflow-hidden rounded-3xl bg-gradient-to-br from-mv-cream via-white to-mv-cream p-6 ring-2 ring-mv-gold/50 sm:p-7"
    >
      <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-mv-gold/15" />
      <div className="relative flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-mv-gold-light to-mv-gold-deep text-white shadow-md">
          <Gift className="size-6" />
        </span>
        <div>
          <h2 className="font-display text-xl font-extrabold text-mv-gold-deep sm:text-2xl">{labels.title}</h2>
          <p className="text-sm text-muted-foreground">{labels.note}</p>
        </div>
      </div>
      <ul className={`relative mt-5 grid gap-3 ${gifts.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {gifts.map((g, i) => {
          const Icon = KIND_ICON[g.kind]
          return (
            <li key={`${g.title}-${i}`} className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-mv-gold/30">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mv-deep-navy text-mv-gold">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-mv-deep-navy px-2 py-0.5 text-[10px] font-bold tracking-wide text-mv-gold uppercase">{labels.kinds[g.kind]}</span>
                  {g.day && <span className="text-xs font-semibold text-mv-journey-blue">Ngày {g.day}</span>}
                </span>
                <span className="mt-1 block font-display font-bold text-mv-deep-navy">{g.title}</span>
                {g.text && <span className="mt-0.5 block text-sm leading-relaxed text-foreground/80">{g.text}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
