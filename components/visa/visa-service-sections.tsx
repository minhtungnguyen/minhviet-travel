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
import {
  commonVisaDocuments,
  visaCountries,
  visaRegions,
  visaServiceScope,
  visaSteps,
} from '@/lib/visa/visa-service-content'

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
            Minh Việt tư vấn loại visa phù hợp, gửi checklist giấy tờ theo hồ sơ của bạn và rà soát trước khi nộp, cho các
            nước Hàn Quốc, Nhật Bản, Trung Quốc, Đài Loan, châu Âu, Anh, Mỹ, Úc.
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
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-8 ring-white">
            <Image
              src="/brand-flatlay.webp"
              alt="Hộ chiếu, vali và giấy tờ chuẩn bị cho chuyến đi nước ngoài"
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="absolute -bottom-8 -left-4 w-40 overflow-hidden rounded-2xl shadow-xl ring-4 ring-white sm:-left-10 sm:w-52">
            <div className="relative aspect-square">
              <Image src="/tour-europe.webp" alt="Phố cổ châu Âu" fill sizes="208px" className="object-cover" />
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
        </div>
      </div>
    </section>
  )
}

export function VisaHighlights() {
  return (
    <HighlightsStrip
      items={[
        { icon: Globe2, title: '8 thị trường phổ biến', text: 'Châu Á, châu Âu, Mỹ, Úc' },
        { icon: ClipboardCheck, title: 'Checklist riêng', text: 'Theo nghề nghiệp, độ tuổi, mục đích' },
        { icon: BadgeCheck, title: 'Rà soát trước khi nộp', text: 'Hạn chế thiếu sót, phải bổ sung' },
        { icon: Briefcase, title: 'Đoàn doanh nghiệp', text: 'Kết hợp vé, khách sạn, MICE' },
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
    </section>
  )
}

export function VisaCountries() {
  return (
    <section id="ho-so-theo-nuoc" className="section-py-lg scroll-mt-40 bg-white">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Hồ sơ theo từng nước"
          title="Visa các nước: cách nộp và giấy tờ tham khảo"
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
                      className="flex scroll-mt-40 flex-col rounded-3xl border border-mv-border-soft bg-gradient-to-b from-mv-ice-blue/70 to-white p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h4 className="font-display text-2xl font-bold text-mv-deep-navy">Visa {country.name}</h4>
                          <p className="mt-1 text-sm font-medium text-mv-journey-blue">{country.visaType}</p>
                        </div>
                        <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-mv-journey-blue shadow-sm ring-1 ring-mv-border-soft">
                          <Stamp className="size-5" aria-hidden />
                        </span>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-mv-slate">{country.howToApply}</p>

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
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <p className="mt-10 rounded-2xl bg-mv-ice-blue px-5 py-4 text-sm text-mv-slate">
          Cần visa nước khác, visa du học, thăm thân hay định cư? Gửi yêu cầu, chuyên viên sẽ cho bạn biết Minh Việt có hỗ trợ
          được không và chỉ dẫn nguồn chính thức.
        </p>
      </div>
    </section>
  )
}

export function VisaCrossSell() {
  const items = [
    {
      icon: ShieldCheck,
      title: 'Bảo hiểm du lịch quốc tế',
      text: 'Nhiều nước yêu cầu bảo hiểm trong hồ sơ visa. Tính phí theo hành trình trong 1 phút.',
      href: '/insurance',
      cta: 'Xem bảo hiểm du lịch',
    },
    {
      icon: Plane,
      title: 'Vé máy bay',
      text: 'Đặt chỗ vé khứ hồi đúng lịch trình để nộp kèm hồ sơ, xuất vé khi có visa.',
      href: '/ve-may-bay',
      cta: 'Xem vé máy bay',
    },
    {
      icon: Users,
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
          {items.map(({ icon: Icon, title, text, href, cta }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full flex-col rounded-3xl border border-mv-border-soft p-6 transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgb(22_119_210/0.45)]"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-mv-sky-cyan to-mv-journey-blue text-white">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="mt-5 text-lg font-bold text-mv-deep-navy">{title}</span>
                <span className="mt-2 flex-1 text-sm leading-relaxed text-mv-slate">{text}</span>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
                  {cta}
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
