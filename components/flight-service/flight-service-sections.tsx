import Image from 'next/image'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import Link from 'next/link'
import {
  ArrowRight,
  Briefcase,
  Building2,
  ChevronDown,
  Clock,
  CreditCard,
  Globe,
  Landmark,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  PlaneTakeoff,
  QrCode,
  Search,
  ShieldCheck,
  Store,
  Ticket,
  Users,
} from 'lucide-react'
import {
  FLIGHT_HOTLINE_DISPLAY,
  FLIGHT_HOTLINE_TEL,
  FLIGHT_OFFICE_ADDRESS,
  FLIGHT_ZALO_HREF,
  bookingSiteHref,
  flightDestinations,
} from '@/lib/flight/flight-service-content'
import { cn } from '@/lib/utils'
import type { PublicFaqGroup } from '@/lib/faq/public-faq'
import { MascotHeading } from '@/components/mascot/mascot-heading'
import type { FlightPageContent } from '@/lib/flight/flight-page-content'
import { FlightHeroSlider } from '@/components/flight-service/flight-hero-slider'

/* Shared CTA styles. Orange matches the "Tìm chuyến bay" button on
   minhvietbooking.com so the hand-off feels like one journey. */
const ctaPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-mv-ticket-orange px-6 py-3.5 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgb(232_99_10/0.55)] transition hover:-translate-y-0.5 hover:bg-[#d4570a] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mv-ticket-orange/30'
const ctaSecondary =
  'inline-flex items-center justify-center gap-2 rounded-full border border-mv-journey-blue/25 bg-white px-6 py-3.5 text-base font-semibold text-mv-brand-blue transition hover:border-mv-journey-blue hover:bg-mv-mist-blue focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mv-journey-blue/20'

function SectionTitle({
  eyebrow,
  title,
  description,
  center,
}: {
  eyebrow: string
  title: string
  description?: string
  center?: boolean
}) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">{eyebrow}</p>
      <h2 className="mt-2 font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">{title}</h2>
      {description && <p className="mt-3 text-base leading-relaxed text-mv-slate sm:text-lg">{description}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

const quickRoutes = [
  'Hải Phòng → TP. Hồ Chí Minh',
  'Hải Phòng → Đà Nẵng',
  'Hải Phòng → Phú Quốc',
  'Hải Phòng → Nha Trang',
  'Hà Nội → Bangkok',
  'Hà Nội → Seoul',
]

export function FlightServiceHero({ content }: { content: FlightPageContent }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#dff2ff] via-[#f0f9ff] to-white">
      {/* soft clouds + sun glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-[-10%] size-[520px] rounded-full bg-[radial-gradient(circle,rgb(255_214_140/0.55),transparent_65%)]" />
        <div className="absolute top-40 -left-24 h-40 w-96 rounded-full bg-white/80 blur-2xl" />
        <div className="absolute bottom-10 right-1/3 h-32 w-80 rounded-full bg-white/70 blur-2xl" />
        <svg
          className="absolute left-0 top-28 hidden h-[420px] w-full lg:block"
          viewBox="0 0 1440 420"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M-20 360 C 300 300, 520 120, 860 150 S 1300 60, 1460 20"
            stroke="#25a9e0"
            strokeOpacity="0.35"
            strokeWidth="2.5"
            strokeDasharray="2 12"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="container-mv relative grid items-center gap-12 pb-16 pt-36 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-52">
        <div>
          <nav aria-label="Breadcrumb" className="mb-5 text-sm text-mv-slate">
            <Link href="/" className="hover:text-mv-journey-blue">Trang chủ</Link>
            <span className="mx-2 text-mv-slate/50">/</span>
            <span className="font-medium text-mv-deep-navy">Vé máy bay</span>
          </nav>

          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/15">
            <PlaneTakeoff className="size-4" aria-hidden />
            Phòng vé Minh Việt · Hải Phòng
          </p>

          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl lg:text-[3.4rem]">
            Vé máy bay nội địa &amp; quốc tế,{' '}
            <span className="bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan bg-clip-text text-transparent">
              đặt nhanh, giá rõ ràng
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">
            Tìm chuyến, so sánh giá các hãng và đặt vé trực tuyến trên website phòng vé của Minh Việt. Cần người tư vấn?
            Gọi tổng đài, nhắn Zalo hoặc ghé văn phòng tại Lạch Tray, Hải Phòng.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={bookingSiteHref('hero')} className={ctaPrimary}>
              <Search className="size-5" aria-hidden />
              Tìm chuyến bay ngay
            </a>
            <a href={FLIGHT_HOTLINE_TEL} className={ctaSecondary}>
              <Phone className="size-5" aria-hidden />
              Gọi {FLIGHT_HOTLINE_DISPLAY}
            </a>
          </div>
          <p className="mt-3 text-sm text-mv-slate/80">
            Bạn sẽ được chuyển sang <strong className="font-semibold text-mv-brand-blue">minhvietbooking.com</strong>, website
            đặt vé chính thức của Minh Việt.
          </p>

          <div className="mt-8">
            <p className="text-sm font-semibold text-mv-deep-navy">Chặng bay được tìm nhiều</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {quickRoutes.map((route) => (
                <li key={route}>
                  <a
                    href={bookingSiteHref('quick-route')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-sky-cyan"
                  >
                    <Plane className="size-3.5 text-mv-sky-cyan" aria-hidden />
                    {route}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* photo collage */}
        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-8 ring-white">
            <FlightHeroSlider slides={content.hero.slides} autoplaySeconds={content.hero.autoplaySeconds} />
          </div>
          <div className="absolute -bottom-10 -right-2 w-24 overflow-hidden rounded-2xl shadow-xl ring-4 ring-white sm:-bottom-14 sm:-left-14 sm:right-auto sm:w-40 lg:-bottom-20 lg:-left-20 lg:w-44">
            <div className="relative aspect-square">
              <Image
                src={content.hero.insetImage.src}
                alt={content.hero.insetImage.alt}
                fill
                sizes="208px"
                className="object-cover"
              />
            </div>
          </div>
          <div className="absolute -top-5 right-3 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur sm:-right-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
              <Phone className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-xs text-mv-slate">Tổng đài đặt vé</span>
              <span className="block font-display text-lg font-bold text-mv-deep-navy">{FLIGHT_HOTLINE_DISPLAY}</span>
            </span>
          </div>
          <div className="absolute -bottom-6 right-4 hidden items-center gap-2 rounded-full bg-mv-journey-blue px-4 py-2 text-sm font-semibold text-white shadow-lg sm:flex">
            <Globe className="size-4" aria-hidden />
            Nội địa &amp; quốc tế
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Highlights strip                                                    */
/* ------------------------------------------------------------------ */

const highlights = [
  { icon: Ticket, title: 'Nội địa & quốc tế', text: 'Một chiều, khứ hồi, nhiều hãng bay' },
  { icon: Search, title: 'Tìm vé rẻ trong tháng', text: 'So sánh giá giữa các ngày trước khi chọn' },
  { icon: CreditCard, title: 'Thanh toán linh hoạt', text: 'Chuyển khoản, QR, thẻ, Payoo, tại văn phòng' },
  { icon: MapPin, title: 'Văn phòng tại Hải Phòng', text: 'Gặp trực tiếp khi cần hỗ trợ' },
]

export function FlightServiceHighlights() {
  return (
    <section className="relative z-10 bg-white">
      <div className="container-mv">
        <ul className="-mt-4 grid gap-4 rounded-3xl bg-white p-4 shadow-[0_20px_50px_-24px_rgb(7_29_58/0.25)] ring-1 ring-mv-border-soft sm:grid-cols-2 sm:p-6 lg:-mt-10 lg:grid-cols-4">
          {highlights.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl p-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-mv-sky-cyan to-mv-journey-blue text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold text-mv-deep-navy">{title}</span>
                <span className="mt-0.5 block text-sm text-mv-slate">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Booking channels                                                    */
/* ------------------------------------------------------------------ */

export function FlightServiceChannels() {
  const channels = [
    {
      icon: Globe,
      title: 'Đặt trực tuyến',
      text: 'Nhanh và tiện nhất: tự tìm chuyến, chọn giờ bay và đặt vé trên minhvietbooking.com.',
      action: { label: 'Mở minhvietbooking.com', href: bookingSiteHref('channels') },
    },
    {
      icon: MessageCircle,
      title: 'Nhắn Zalo / Messenger',
      text: 'Gửi hành trình mong muốn, nhân viên tìm chuyến phù hợp và gửi lại phương án.',
      action: { label: 'Chat Zalo', href: FLIGHT_ZALO_HREF, external: true },
    },
    {
      icon: Phone,
      title: 'Gọi tổng đài',
      text: `Tổng đài ${FLIGHT_HOTLINE_DISPLAY} hỗ trợ đặt vé, đổi vé và giải đáp thắc mắc.`,
      action: { label: `Gọi ${FLIGHT_HOTLINE_DISPLAY}`, href: FLIGHT_HOTLINE_TEL },
    },
    {
      icon: Building2,
      title: 'Đến văn phòng',
      text: FLIGHT_OFFICE_ADDRESS,
      action: { label: 'Xem trang liên hệ', href: '/contact', internal: true },
    },
  ]

  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Cách đặt vé"
          title="Đặt vé theo cách bạn thấy tiện"
          description="Tự đặt online trong vài phút, hoặc để nhân viên Phòng vé Minh Việt làm giúp."
        />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map(({ icon: Icon, title, text, action }, index) => (
            <li
              key={title}
              className="group flex flex-col rounded-3xl border border-mv-border-soft bg-gradient-to-b from-mv-ice-blue to-white p-6 transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgb(22_119_210/0.45)]"
            >
              <div className="flex items-center justify-between">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-mv-journey-blue shadow-sm ring-1 ring-mv-border-soft">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="font-display text-4xl font-extrabold text-mv-sky-cyan/25">0{index + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-mv-deep-navy">{title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-mv-slate">{text}</p>
              {action.internal ? (
                <Link href={action.href} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
                  {action.label}
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              ) : (
                <a
                  href={action.href}
                  {...(action.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue"
                >
                  {action.label}
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Destinations                                                        */
/* ------------------------------------------------------------------ */

export function FlightServiceDestinations() {
  return (
    <section className="section-py-lg bg-gradient-to-b from-[#f0f9ff] to-white">
      <div className="container-mv">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionTitle
            eyebrow="Cảm hứng cho chuyến bay tới"
            title="Hôm nay bạn muốn bay đi đâu?"
            description="Chọn một điểm đến để xem lịch bay và giá cập nhật trên minhvietbooking.com."
          />
          <a href={bookingSiteHref('destinations-all')} className={cn(ctaSecondary, 'self-start lg:self-auto')}>
            Xem tất cả chuyến bay
            <ArrowRight className="size-4" aria-hidden />
          </a>
        </div>

        <ul className="mt-10 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {flightDestinations.map((destination, index) => (
            <li key={destination.city} className={cn(index === 0 && 'col-span-2 lg:row-span-2')}>
              <a
                href={bookingSiteHref(`destination-${destination.city}`)}
                className="group relative block h-full min-h-[220px] overflow-hidden rounded-3xl"
              >
                <Image
                  src={destination.image.src}
                  alt={destination.image.alt}
                  fill
                  sizes={index === 0 ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'}
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                  <p className="text-xs font-medium uppercase tracking-wider text-white/85">{destination.country}</p>
                  <p className={cn('font-display font-bold', index === 0 ? 'text-3xl' : 'text-xl')}>{destination.city}</p>
                  <p className="mt-1 line-clamp-1 text-sm text-white/85">{destination.note}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-mv-brand-blue transition group-hover:bg-mv-ticket-orange group-hover:text-white">
                    Xem chuyến bay
                    <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* How it works + payment                                              */
/* ------------------------------------------------------------------ */

const steps = [
  { title: 'Tìm chuyến', text: 'Nhập điểm đi, điểm đến, ngày bay và số hành khách trên minhvietbooking.com.' },
  { title: 'Chọn chuyến & điền thông tin', text: 'So sánh giờ bay, hãng, giá rồi nhập họ tên hành khách đúng giấy tờ.' },
  { title: 'Thanh toán', text: 'Chọn hình thức phù hợp và thanh toán trong thời hạn giữ chỗ.' },
  { title: 'Nhận mã đặt chỗ', text: 'Kiểm tra lại đơn hàng bất cứ lúc nào bằng mã đơn hàng.' },
]

const payments = [
  { icon: Building2, title: 'Tại văn phòng Phòng vé Minh Việt' },
  { icon: QrCode, title: 'Quét mã QR ngân hàng, ví điện tử' },
  { icon: CreditCard, title: 'Cổng ZaloPay, OnePay (thẻ nội địa, quốc tế)' },
  { icon: Store, title: 'Cửa hàng tiện lợi qua Payoo' },
  { icon: Landmark, title: 'Chuyển khoản ngân hàng' },
]

export function FlightServiceHowItWorks() {
  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <MascotHeading spot="spotBooking">
            <SectionTitle eyebrow="Quy trình" title="Đặt vé online trong 4 bước" />
          </MascotHeading>
          <ol className="mt-8 space-y-4">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4 rounded-2xl border border-mv-border-soft p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mv-ticket-orange font-display text-lg font-bold text-white">
                  {index + 1}
                </span>
                <span>
                  <span className="block font-semibold text-mv-deep-navy">{step.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-mv-slate">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <a href={bookingSiteHref('steps')} className={cn(ctaPrimary, 'mt-8')}>
            Bắt đầu tìm chuyến
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#e6f5ff] to-[#f5fbff] p-6 ring-1 ring-mv-border-soft sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">Thanh toán</p>
          <h3 className="mt-2 font-display text-2xl font-bold text-mv-deep-navy">Nhiều cách thanh toán</h3>
          <ul className="mt-6 space-y-3">
            {payments.map(({ icon: Icon, title }) => (
              <li key={title} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
                <span className="flex size-9 items-center justify-center rounded-lg bg-mv-mist-blue text-mv-journey-blue">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-medium text-mv-deep-navy">{title}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 flex items-start gap-2 text-sm text-mv-slate">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
            Chỉ chuyển khoản vào tài khoản công ty công bố trên minhvietbooking.com. Nhân viên không bao giờ hỏi mật khẩu hay mã OTP.
          </p>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Group & business                                                    */
/* ------------------------------------------------------------------ */

export function FlightServiceGroups() {
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan p-8 text-white sm:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-72 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-24 right-40 size-56 rounded-full bg-white/10" />
          <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
                <Briefcase className="size-4" aria-hidden />
                Vé đoàn &amp; doanh nghiệp
              </p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
                Bay theo đoàn, công tác thường xuyên?
              </h2>
              <p className="mt-3 max-w-xl text-white/90">
                Gửi hành trình, ngày bay và số khách, Minh Việt báo giá và giữ chỗ theo đoàn. Có thể kết hợp vé máy bay với khách sạn,
                tour, hội nghị và sự kiện cho doanh nghiệp.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-mv-brand-blue transition hover:bg-mv-mist-blue"
              >
                <Users className="size-5" aria-hidden />
                Gửi yêu cầu báo giá đoàn
              </Link>
              <Link
                href="/mice"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/60 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
              >
                Dịch vụ MICE cho doanh nghiệp
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Native <details>/<summary>: every answer is in the server HTML (search
 * engines read it even when collapsed) and works without JavaScript.
 * The same text feeds FAQPage JSON-LD in FlightServiceJsonLd.
 */
export function FlightServiceFaq({ groups }: { groups: PublicFaqGroup[] }) {
  return (
    <section id="hoi-dap" className="section-py-lg scroll-mt-40 bg-gradient-to-b from-white to-[#f0f9ff]">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Hỏi đáp"
          title="Câu hỏi thường gặp khi đặt vé máy bay"
          description="Giải đáp về đặt vé, giá và thanh toán, đổi hoàn, hành lý, giấy tờ và vé đoàn. Chưa thấy câu trả lời? Gọi tổng đài để được hỗ trợ."
          center
        />

        <nav aria-label="Chủ đề hỏi đáp" className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2">
          {groups.map((group) => (
            <a
              key={group.id}
              href={`#${group.id}`}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-sky-cyan"
            >
              {group.title}
            </a>
          ))}
        </nav>

        <FaqSideRails path="/ve-may-bay" className="mx-auto mt-10 max-w-3xl space-y-10">
          {groups.map((group) => (
            <div key={group.id} id={group.id} className="scroll-mt-40">
              <h3 className="flex items-center gap-2 font-display text-xl font-bold text-mv-deep-navy">
                <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-mv-sky-cyan to-mv-journey-blue" aria-hidden />
                {group.title}
              </h3>
              <div className="mt-4 divide-y divide-mv-border-soft overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-mv-border-soft">
                {group.items.map((item) => (
                  <details key={item.id} id={item.id} className="group/faq">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4 text-left font-semibold text-mv-deep-navy transition hover:bg-mv-ice-blue [&::-webkit-details-marker]:hidden">
                      <h4 className="text-base">{item.question}</h4>
                      <ChevronDown
                        className="mt-0.5 size-5 shrink-0 text-mv-journey-blue transition group-open/faq:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <p className="px-5 pb-5 text-[15px] leading-relaxed text-mv-slate">{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </FaqSideRails>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Final CTA                                                           */
/* ------------------------------------------------------------------ */

export function FlightServiceFinalCta() {
  return (
    <section className="section-py-lg bg-[#f0f9ff]">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-white p-8 text-center shadow-[0_30px_60px_-30px_rgb(22_119_210/0.35)] ring-1 ring-mv-border-soft sm:p-14">
          <div aria-hidden className="absolute -left-10 -top-10 size-48 rounded-full bg-[radial-gradient(circle,rgb(255_214_140/0.5),transparent_70%)]" />
          <Plane className="mx-auto size-10 -rotate-12 text-mv-sky-cyan" aria-hidden />
          <h2 className="mt-4 font-display text-3xl font-bold text-mv-deep-navy sm:text-4xl">Sẵn sàng cho chuyến bay tiếp theo?</h2>
          <p className="mx-auto mt-3 max-w-xl text-mv-slate">
            Xem lịch bay và giá cập nhật trên minhvietbooking.com, hoặc gọi tổng đài để nhân viên Phòng vé Minh Việt đặt giúp bạn.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={bookingSiteHref('final-cta')} className={ctaPrimary}>
              <Search className="size-5" aria-hidden />
              Tìm chuyến bay trên minhvietbooking.com
            </a>
            <a href={FLIGHT_ZALO_HREF} target="_blank" rel="noopener noreferrer" className={ctaSecondary}>
              <MessageCircle className="size-5" aria-hidden />
              Nhắn Zalo
            </a>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-mv-slate">
            <Clock className="size-4" aria-hidden />
            Tổng đài {FLIGHT_HOTLINE_DISPLAY} · {FLIGHT_OFFICE_ADDRESS}
          </p>
        </div>
      </div>
    </section>
  )
}
