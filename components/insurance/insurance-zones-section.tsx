import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { SectionTitle } from '@/components/service-page/service-ui'
import { formatVnd } from '@/lib/flight/flight-format'
import type { InsuranceZone, PremiumRate } from '@/types/insurance'

/**
 * The three DBV coverage zones as photo cards, each with its lowest
 * premium (plan A, 1–5 days) read straight from the rate table, so the
 * "phí từ" figure can never drift from the calculator.
 */
const ZONES: { zone: InsuranceZone; title: string; places: string; image: { src: string; alt: string } }[] = [
  {
    zone: 'SOUTHEAST_ASIA',
    title: 'Đông Nam Á',
    places: 'Thái Lan, Singapore, Malaysia, Indonesia...',
    image: { src: '/dest-thailand.webp', alt: 'Chùa Wat Arun bên sông Chao Phraya, Bangkok' },
  },
  {
    zone: 'ASIA_AUS_NZ',
    title: 'Châu Á, Úc & New Zealand',
    places: 'Hàn Quốc, Trung Quốc, Đài Loan, Úc... (không gồm Nhật Bản)',
    image: { src: '/tour-korea.webp', alt: 'Cung điện cổ mùa lá đỏ ở Seoul, Hàn Quốc' },
  },
  {
    zone: 'GLOBAL',
    title: 'Toàn cầu',
    places: 'Châu Âu, Mỹ, Nhật Bản và mọi điểm đến khác',
    image: { src: '/tour-europe.webp', alt: 'Làng ven hồ dưới chân núi tuyết ở châu Âu' },
  },
]

export function InsuranceZonesSection({ premiumRates }: { premiumRates: PremiumRate[] }) {
  const minRate = (zone: InsuranceZone) =>
    Math.min(...premiumRates.filter((rate) => rate.zone === zone).map((rate) => rate.rate.vnd))

  return (
    <section className="section-py-lg bg-gradient-to-b from-white to-[#f0f9ff]">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Bạn sắp đi đâu?"
          title="Chọn vùng, xem phí khởi điểm"
          description="Phí thấp nhất cho mỗi vùng (gói A, chuyến 1 đến 5 ngày) theo biểu phí của DBV. Tính đúng phí cho hành trình của bạn ở công cụ bên dưới."
        />
        <ul className="mt-10 grid gap-5 md:grid-cols-3">
          {ZONES.map(({ zone, title, places, image }) => (
            <li key={zone}>
              <a href="#insurance-calculator" className="group relative block h-80 overflow-hidden rounded-3xl shadow-sm">
                <Image src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                  <p className="font-display text-2xl font-bold">{title}</p>
                  <p className="mt-1 text-sm text-white/85">{places}</p>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <p>
                      <span className="block text-xs uppercase tracking-wider text-white/75">Phí từ</span>
                      <span className="font-display text-2xl font-extrabold text-[#ffd166]">{formatVnd(minRate(zone))}</span>
                      <span className="text-sm text-white/80">/người</span>
                    </p>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-mv-brand-blue transition group-hover:bg-mv-ticket-orange group-hover:text-white">
                      Tính phí
                      <ArrowRight className="size-3.5" aria-hidden />
                    </span>
                  </div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
