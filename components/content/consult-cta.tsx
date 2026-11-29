import Link from 'next/link'
import { MessageCircle, Phone } from 'lucide-react'
import { ORGANIZATION_PHONE } from '@/constants/seo'

const DISPLAY_PHONE = '0934 368 132'

/** Lead CTA shown on every hub page: hotline + consultation form. */
export function ConsultCta({ compact = false }: { compact?: boolean }) {
  return (
    <aside className="rounded-2xl bg-mv-deep-navy p-6 text-white">
      <p className="font-display text-lg font-bold">Cần tư vấn hành trình?</p>
      {!compact && (
        <p className="mt-2 text-sm text-white/75">
          Chuyên viên Minh Việt Travel tư vấn miễn phí lịch trình, báo giá và thủ tục cho cá nhân, gia đình và doanh nghiệp.
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2.5">
        <a
          href={`tel:${ORGANIZATION_PHONE}`}
          data-track="hotline-click"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-mv-deep-navy transition-colors hover:bg-mv-mist-blue"
        >
          <Phone className="size-4" aria-hidden /> Gọi {DISPLAY_PHONE}
        </a>
        <Link
          href="/contact"
          data-track="cta-click"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
        >
          <MessageCircle className="size-4" aria-hidden /> Gửi yêu cầu tư vấn
        </Link>
      </div>
    </aside>
  )
}
