import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe2,
  Info,
  Phone,
  Plane,
  ShieldCheck,
  Stamp,
  Users,
} from 'lucide-react'
import {
  Breadcrumb,
  HighlightsStrip,
  SectionTitle,
  SkyBackdrop,
  StepList,
  ctaPrimary,
  ctaSecondary,
} from '@/components/service-page/service-ui'
import { MV_HOTLINE_DISPLAY, MV_HOTLINE_TEL } from '@/lib/service-page/contact'
import { cn } from '@/lib/utils'
import {
  aseanVisaFree,
  commonVisaDocuments,
  visaCountries,
  visaRegions,
  visaServiceScope,
  visaSteps,
} from '@/lib/visa/visa-service-content'
import type { VisaSupportService } from '@/lib/visa/visa-catalog'

export const VISA_FORM_ID = 'nhan-tu-van'

export function VisaHero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#dff2ff] via-[#f0f9ff] to-white">
      <SkyBackdrop />
      <div className="container-mv relative grid items-center gap-12 pb-16 pt-36 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-52">
        <div>
          <Breadcrumb current="Visa" />
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/15">
            <Stamp className="size-4" aria-hidden />
            Dịch vụ visa · Minh Việt Travel Hải Phòng
          </p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl lg:text-[3.4rem]">
            Làm visa du lịch, công tác{' '}
            <span className="bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan bg-clip-text text-transparent">
              hồ sơ rõ ràng, đúng quy định
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">
            Hơn 30 quốc gia và vùng lãnh thổ, từ Hàn Quốc, Nhật Bản, châu Âu, Mỹ, Úc đến Dubai, Ấn Độ, Thổ Nhĩ Kỳ. Minh Việt tư vấn đúng
            loại visa, gửi checklist theo hồ sơ của bạn và rà soát trước khi nộp.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={`#${VISA_FORM_ID}`} className={ctaPrimary}>
              <ClipboardCheck className="size-5" aria-hidden />
              Nhận tư vấn visa
            </a>
            <a href={MV_HOTLINE_TEL} className={ctaSecondary}>
              <Phone className="size-5" aria-hidden />
              Gọi {MV_HOTLINE_DISPLAY}
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2">
            {visaCountries.map((country) => (
              <li key={country.id}>
                <a
                  href={`#visa-${country.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft transition hover:ring-mv-sky-cyan"
                >
                  <Globe2 className="size-3.5 text-mv-sky-cyan" aria-hidden />
                  Visa {country.name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="grid grid-cols-[1.25fr_1fr] gap-3 sm:gap-4">
            <div className="relative row-span-2 aspect-[3/4] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-4 ring-white sm:ring-8">
              <Image
                src="/tour-tokyo.webp"
                alt="Núi Phú Sĩ và Tokyo mùa hoa anh đào"
                fill
                priority
                sizes="(min-width: 1024px) 330px, 55vw"
                className="object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-mv-deep-navy">
                Nhật Bản
              </span>
            </div>
            <div className="relative aspect-square overflow-hidden rounded-3xl shadow-lg ring-4 ring-white">
              <Image
                src="/tour-europe.webp"
                alt="Làng ven hồ dưới chân núi tuyết ở châu Âu"
                fill
                sizes="(min-width: 1024px) 260px, 45vw"
                className="object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-mv-deep-navy">
                Châu Âu
              </span>
            </div>
            <div className="relative aspect-square overflow-hidden rounded-3xl shadow-lg ring-4 ring-white">
              <Image
                src="/tour-korea.webp"
                alt="Cung điện cổ mùa lá đỏ ở Seoul"
                fill
                sizes="(min-width: 1024px) 260px, 45vw"
                className="object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-mv-deep-navy">
                Hàn Quốc
              </span>
            </div>
          </div>
          <div className="absolute -top-5 right-3 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur sm:-right-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
              <FileCheck2 className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-xs text-mv-slate">Checklist hồ sơ</span>
              <span className="block font-display text-lg font-bold text-mv-deep-navy">theo từng nước</span>
            </span>
          </div>
          <div className="absolute -bottom-5 left-4 hidden items-center gap-2 rounded-full bg-mv-ticket-orange px-4 py-2 text-sm font-semibold text-white shadow-lg sm:flex">
            <Stamp className="size-4" aria-hidden />Hơn 30 quốc gia
          </div>
        </div>
      </div>
    </section>
  )
}

export function VisaHighlights() {
  return (
    <HighlightsStrip
      items={[
        {
          icon: Globe2,
          title: 'Hơn 30 quốc gia',
          text: 'Visa dán, e-visa, gia hạn',
        },
        {
          icon: ClipboardCheck,
          title: 'Checklist riêng',
          text: 'Theo nghề nghiệp, độ tuổi, mục đích',
        },
        {
          icon: BadgeCheck,
          title: 'Rà soát trước khi nộp',
          text: 'Hạn chế thiếu sót, phải bổ sung',
        },
        {
          icon: Briefcase,
          title: 'Đoàn doanh nghiệp',
          text: 'Kết hợp vé, khách sạn, MICE',
        },
      ]}
    />
  )
}

export function VisaScope() {
  const icons = [Info, ClipboardCheck, BadgeCheck, Plane]
  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Minh Việt hỗ trợ gì"
          title="Đồng hành từ lúc chọn visa đến khi nhận hộ chiếu"
          description="Như có người quen làm hồ sơ nhiều lần đi cùng: bạn biết cần gì, làm trước việc nào, tránh sai sót nào."
        />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visaServiceScope.map((item, index) => {
            const Icon = icons[index] ?? Info
            return (
              <li
                key={item.title}
                className="flex flex-col rounded-3xl border border-mv-border-soft bg-gradient-to-b from-mv-ice-blue to-white p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-mv-journey-blue shadow-sm ring-1 ring-mv-border-soft">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <span className="font-display text-4xl font-extrabold text-mv-sky-cyan/25">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-mv-deep-navy">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mv-slate">{item.text}</p>
              </li>
            )
          })}
        </ul>
        <p className="mt-6 flex items-start gap-2 text-sm text-mv-slate">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
          Quyết định cấp visa thuộc cơ quan lãnh sự của nước đến. Minh Việt không cam kết kết quả và không làm giấy tờ sai sự thật.
        </p>
      </div>
    </section>
  )
}

export function VisaProcess() {
  return (
    <section className="section-py-lg bg-gradient-to-b from-[#f0f9ff] to-white">
      <div className="container-mv grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <SectionTitle eyebrow="Quy trình" title="Làm visa cùng Minh Việt trong 5 bước" />
          <div className="mt-8">
            <StepList steps={visaSteps} />
          </div>
          <a href={`#${VISA_FORM_ID}`} className={`${ctaPrimary} mt-8`}>
            Bắt đầu với bước 1
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </div>

        <div className="self-start space-y-5">
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl shadow-lg ring-4 ring-white">
            <Image
              src="/images/combo/trip-planning.jpg"
              alt="Cùng nhau lên kế hoạch chuyến đi trên bản đồ"
              fill
              sizes="(min-width: 1024px) 480px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="self-start rounded-3xl bg-white p-6 shadow-sm ring-1 ring-mv-border-soft sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">Giấy tờ thường cần</p>
            <h3 className="mt-2 font-display text-2xl font-bold text-mv-deep-navy">Checklist chung cho visa du lịch</h3>
            <ul className="mt-6 space-y-3">
              {commonVisaDocuments.map((doc) => (
                <li key={doc} className="flex items-start gap-3 text-sm leading-relaxed text-mv-deep-navy">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-mv-sky-cyan" aria-hidden />
                  {doc}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-mv-slate">
              Mỗi nước có danh mục riêng, xem chi tiết bên dưới. Danh mục chính thức luôn theo cơ quan lãnh sự tại thời điểm nộp.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function VisaCountries() {
  return (
    <section id="ho-so-theo-nuoc" className="section-py-lg scroll-mt-40 bg-white">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Các nước được hỏi nhiều nhất"
          title="Hồ sơ visa phổ biến: cách nộp và giấy tờ tham khảo"
          description="Tóm tắt từ trang chính thức của đại sứ quán, trung tâm tiếp nhận thị thực và cổng thông tin chính phủ. Bấm vào nguồn để xem bản gốc."
        />

        <div className="mt-10 space-y-12">
          {visaRegions.map((region) => {
            const countries = visaCountries.filter((country) => country.region === region.id)
            if (countries.length === 0) return null
            return (
              <div key={region.id}>
                <h3 className="flex items-center gap-2 font-display text-xl font-bold text-mv-deep-navy">
                  <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-mv-sky-cyan to-mv-journey-blue" aria-hidden />
                  {region.title}
                </h3>
                <ul className="mt-5 grid gap-5 lg:grid-cols-2">
                  {countries.map((country) => (
                    <li
                      key={country.id}
                      id={`visa-${country.id}`}
                      className="group flex scroll-mt-40 flex-col overflow-hidden rounded-3xl border border-mv-border-soft bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgb(22_119_210/0.45)]"
                    >
                      <div className={cn('relative h-48 overflow-hidden sm:h-56', !country.image && cn('bg-gradient-to-br', country.tint))}>
                        {country.image ? (
                          <Image
                            src={country.image.src}
                            alt={country.image.alt}
                            fill
                            sizes="(min-width: 1024px) 600px, 100vw"
                            className="object-cover transition duration-700 group-hover:scale-105"
                          />
                        ) : (
                          <div aria-hidden className="absolute inset-0">
                            <div className="absolute -right-10 -top-10 size-56 rounded-full bg-white/20" />
                            <div className="absolute -bottom-16 left-10 size-48 rounded-full bg-white/15" />
                            <Plane className="absolute right-8 top-8 size-16 -rotate-12 text-white/70" />
                            <svg
                              className="absolute left-0 top-16 h-24 w-full"
                              viewBox="0 0 600 100"
                              fill="none"
                              preserveAspectRatio="none"
                            >
                              <path
                                d="M0 80 C 150 20, 300 90, 600 10"
                                stroke="white"
                                strokeOpacity="0.6"
                                strokeWidth="2.5"
                                strokeDasharray="3 10"
                                strokeLinecap="round"
                              />
                            </svg>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
                          <div>
                            <h4 className="font-display text-2xl font-bold drop-shadow sm:text-3xl">Visa {country.name}</h4>
                            <p className="mt-0.5 text-sm font-medium text-white/90">{country.visaType}</p>
                          </div>
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/90 text-mv-ticket-orange shadow">
                            <Stamp className="size-5" aria-hidden />
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col p-6 pt-5">
                        <p className="text-sm leading-relaxed text-mv-slate">{country.howToApply}</p>

                        <ul className="mt-4 space-y-2">
                          {country.keyFacts.map((fact) => (
                            <li key={fact} className="flex items-start gap-2 text-sm text-mv-deep-navy">
                              <Info className="mt-0.5 size-4 shrink-0 text-mv-ticket-orange" aria-hidden />
                              {fact}
                            </li>
                          ))}
                        </ul>

                        <details className="group/docs mt-5 rounded-2xl bg-white ring-1 ring-mv-border-soft">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-mv-brand-blue [&::-webkit-details-marker]:hidden">
                            <span className="inline-flex items-center gap-2">
                              <FileText className="size-4" aria-hidden />
                              Giấy tờ tham khảo ({country.documents.length})
                            </span>
                            <ArrowRight className="size-4 transition group-open/docs:rotate-90" aria-hidden />
                          </summary>
                          <ul className="space-y-2 px-4 pb-4">
                            {country.documents.map((doc) => (
                              <li key={doc} className="flex items-start gap-2 text-sm leading-relaxed text-mv-slate">
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mv-sky-cyan" aria-hidden />
                                {doc}
                              </li>
                            ))}
                          </ul>
                        </details>

                        <div className="mt-auto pt-5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-mv-slate/80">Nguồn chính thức</p>
                          <ul className="mt-2 space-y-1">
                            {country.sources.map((source) => (
                              <li key={source.url}>
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="inline-flex items-start gap-1.5 text-sm text-mv-journey-blue hover:underline"
                                >
                                  <ExternalLink className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                                  {source.label}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <p className="mt-10 rounded-2xl bg-mv-ice-blue px-5 py-4 text-sm text-mv-slate">
          Cần visa nước khác? Xem hơn 30 quốc gia ở mục{' '}
          <a href="#tat-ca-visa" className="font-semibold text-mv-journey-blue hover:underline">
            Tất cả visa Minh Việt nhận làm
          </a>{' '}
          ngay bên dưới.
        </p>
      </div>
    </section>
  )
}

export function VisaAseanBand() {
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <div className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#fff4e6] via-[#fffaf0] to-[#e9f7ff] p-6 ring-1 ring-mv-border-soft sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-mv-ticket-orange shadow-sm">
                <Plane className="size-4" aria-hidden />
                Không cần xin visa
              </p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">
                Đông Nam Á: xách vali lên là đi
              </h2>
              <p className="mt-3 text-mv-slate">
                Hộ chiếu phổ thông Việt Nam được miễn thị thực ngắn ngày khi du lịch các nước ASEAN. Chỉ cần hộ chiếu còn hạn từ 6 tháng, vé
                khứ hồi và một gói bảo hiểm du lịch cho yên tâm.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/insurance" className={ctaPrimary}>
                  <ShieldCheck className="size-5" aria-hidden />
                  Bảo hiểm từ 140.000đ
                </Link>
                <Link href="/ve-may-bay" className={ctaSecondary}>
                  Xem vé máy bay
                </Link>
              </div>
            </div>
            <ul className="grid grid-cols-3 gap-3 sm:gap-4">
              {aseanVisaFree.map((place, index) => (
                <li
                  key={place.name}
                  className={cn(
                    'relative aspect-[3/4] overflow-hidden rounded-3xl shadow-lg ring-4 ring-white',
                    index === 1 && 'sm:-translate-y-4',
                  )}
                >
                  <Image
                    src={place.image.src}
                    alt={place.image.alt}
                    fill
                    sizes="(min-width: 1024px) 240px, 33vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <span className="absolute bottom-3 left-3 right-3 font-display text-sm font-bold text-white sm:text-lg">
                    {place.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export function VisaCrossSell() {
  const items = [
    {
      icon: ShieldCheck,
      image: {
        src: '/images/combo/gia-dinh.jpg',
        alt: 'Gia đình đi nghỉ dưỡng bên biển',
      },
      title: 'Bảo hiểm du lịch quốc tế',
      text: 'Nhiều nước yêu cầu bảo hiểm trong hồ sơ visa. Tính phí theo hành trình trong 1 phút.',
      href: '/insurance',
      cta: 'Xem bảo hiểm du lịch',
    },
    {
      icon: Plane,
      image: {
        src: '/images/combo/airplane-window.jpg',
        alt: 'Hành khách ngắm cảnh qua cửa sổ máy bay',
      },
      title: 'Vé máy bay',
      text: 'Đặt chỗ vé khứ hồi đúng lịch trình để nộp kèm hồ sơ, xuất vé khi có visa.',
      href: '/ve-may-bay',
      cta: 'Xem vé máy bay',
    },
    {
      icon: Users,
      image: {
        src: '/images/combo/doanh-nghiep.jpg',
        alt: 'Đoàn doanh nghiệp họp bàn trước chuyến công tác',
      },
      title: 'Đoàn doanh nghiệp, MICE',
      text: 'Visa đoàn công tác, hội chợ, du lịch khen thưởng kết hợp vé, khách sạn, sự kiện.',
      href: '/mice',
      cta: 'Xem dịch vụ MICE',
    },
  ]
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <SectionTitle eyebrow="Đi kèm hồ sơ visa" title="Chuẩn bị trọn chuyến đi ở một nơi" />
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {items.map(({ icon: Icon, image, title, text, href, cta }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border border-mv-border-soft bg-white transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgb(22_119_210/0.45)]"
              >
                <span className="relative block h-44 overflow-hidden">
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition duration-700 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 flex size-11 items-center justify-center rounded-2xl bg-white/95 text-mv-journey-blue shadow">
                    <Icon className="size-5" aria-hidden />
                  </span>
                </span>
                <span className="flex flex-1 flex-col p-6">
                  <span className="text-lg font-bold text-mv-deep-navy">{title}</span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-mv-slate">{text}</span>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
                    {cta}
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function VisaSupportServices({ items }: { items: VisaSupportService[] }) {
  return (
    <section className="section-py-md bg-white">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan p-8 text-white sm:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-72 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-24 right-40 size-56 rounded-full bg-white/10" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              <Users className="size-4" aria-hidden />
              Khách, đối tác nước ngoài đến Việt Nam
            </p>
            <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">Visa và thủ tục cho người nước ngoài tại Việt Nam</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item) => (
                <li key={item.title} className="rounded-2xl bg-white/12 p-5 ring-1 ring-white/25 backdrop-blur-sm">
                  <p className="font-display text-lg font-bold">{item.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/90">{item.text}</p>
                </li>
              ))}
            </ul>
            <a
              href={`#${VISA_FORM_ID}`}
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-mv-brand-blue transition hover:bg-mv-mist-blue"
            >
              Nhận báo giá cho khách của bạn
              <ArrowRight className="size-5" aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
