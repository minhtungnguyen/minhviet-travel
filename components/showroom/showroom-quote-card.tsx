import { CheckCircle2, Gift, MessageCircle, Phone } from 'lucide-react'
import { SHOWROOM_HOTLINE_DISPLAY, SHOWROOM_HOTLINE_TEL, SHOWROOM_ZALO_DEALS_URL, SHOWROOM_ZALO_URL } from '@/lib/showroom/showroom-config'

/**
 * Sidebar in place of a price box. The showroom never shows a price: the
 * three ways to get one are the form below, Zalo and the hotline.
 */
export function ShowroomQuoteCard({ name, noun }: { name: string; noun: string }) {
  return (
    <aside className="rounded-2xl border border-mv-border-soft bg-white p-6 shadow-soft lg:sticky lg:top-56">
      <p className="text-xs font-semibold tracking-[0.16em] text-[#a57a2c] uppercase">Giá theo mùa và theo đoàn</p>
      <h2 className="mt-2 font-display text-xl font-bold text-mv-deep-navy">Nhận báo giá {name}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Cho Minh Việt biết ngày đi và số khách, chuyên viên sẽ gửi giá tốt nhất và tình trạng chỗ của {noun} này.
      </p>
      <ul className="mt-4 space-y-2 text-sm text-foreground/80">
        {['Báo giá trong ngày làm việc', 'Có giá đoàn cho doanh nghiệp', 'Tư vấn chọn hạng phòng phù hợp'].map((line) => (
          <li key={line} className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {line}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col gap-2.5">
        <a
          href="#bao-gia"
          className="inline-flex h-12 items-center justify-center rounded-full bg-mv-journey-blue text-sm font-semibold text-white transition-colors hover:bg-royal"
        >
          Nhận báo giá
        </a>
        <a
          href={SHOWROOM_ZALO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-mv-journey-blue/30 text-sm font-semibold text-mv-journey-blue hover:border-mv-journey-blue"
        >
          <MessageCircle className="size-4" /> Chat Zalo
        </a>
        <a
          href={SHOWROOM_HOTLINE_TEL}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gold/15 text-sm font-semibold text-[#8a6420] hover:bg-gold/25"
        >
          <Phone className="size-4" /> Gọi {SHOWROOM_HOTLINE_DISPLAY}
        </a>
      </div>
      <a
        href={SHOWROOM_ZALO_DEALS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 flex items-center gap-3 rounded-xl bg-gradient-to-r from-orange-50 to-amber-50 p-3.5 text-sm ring-1 ring-orange-100 transition-colors hover:from-orange-100 hover:to-amber-100"
      >
        <Gift className="size-5 shrink-0 text-orange-500" />
        <span>
          <span className="block font-semibold text-mv-deep-navy">Nhóm Zalo Ưu đãi</span>
          <span className="text-xs text-muted-foreground">Nhận tin ưu đãi mới nhất từ Minh Việt</span>
        </span>
      </a>
    </aside>
  )
}
