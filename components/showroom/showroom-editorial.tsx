import Link from 'next/link'
import { ArrowRight, ChevronDown, Check } from 'lucide-react'
import type { ShowroomEditorial } from '@/lib/showroom/showroom-content'
import type { ShowroomArea, ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import { MascotHeading } from '@/components/mascot/mascot-heading'

const EYEBROW = 'text-xs font-semibold tracking-[0.18em] text-[#a57a2c] uppercase'
const H2 = 'mt-2 font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl'

export function ShowroomGuide({
  editorial,
  availableAreas,
  eyebrow = 'Chọn vịnh',
}: {
  editorial: ShowroomEditorial
  availableAreas: Set<string>
  eyebrow?: string
}) {
  if (!editorial.guideTitle || editorial.guides.length === 0) return null
  return (
    <section>
      <MascotHeading spot="spotRelax">
        <p className={EYEBROW}>{eyebrow}</p>
        <h2 className={H2}>{editorial.guideTitle}</h2>
        {editorial.guideIntro && <p className="mt-3 max-w-3xl text-foreground/75">{editorial.guideIntro}</p>}
      </MascotHeading>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {editorial.guides.map((guide) => (
          <div key={guide.title} className="rounded-2xl border border-mv-border-soft bg-gradient-to-br from-white to-mv-ice-blue p-6">
            <h3 className="font-display text-xl font-bold text-mv-deep-navy">{guide.title}</h3>
            <p className="mt-1 text-sm text-mv-journey-blue">{guide.subtitle}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-foreground/85">
              {guide.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-gold" /> {point}
                </li>
              ))}
            </ul>
            {guide.areaSlug && availableAreas.has(guide.areaSlug) && (
              <a href={`#${guide.areaSlug}`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue hover:underline">
                Xem tàu ở {guide.title.toLowerCase()} <ArrowRight className="size-4" />
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

const factValue = (item: ShowroomItem, label: string) => item.facts.find((fact) => fact.label === label)?.value

/** Quick comparison built from stored facts only; a missing figure shows "Đang cập nhật". */
export function ShowroomCompareTable({ items, areas, basePath }: { items: ShowroomItem[]; areas: ShowroomArea[]; basePath: string }) {
  if (items.length < 2) return null
  const areaName = new Map(areas.map((area) => [area.id, area.name]))
  const pending = <span className="text-muted-foreground">Đang cập nhật</span>
  return (
    <section>
      <p className={EYEBROW}>So sánh nhanh</p>
      <h2 className={H2}>Các tàu đặt cạnh nhau</h2>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-mv-border-soft">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-mv-ice-blue text-xs text-mv-deep-navy/70">
            <tr>
              {['Tàu', 'Vịnh', 'Loại', 'Hành trình', 'Số cabin', 'Bến đón'].map((h) => (
                <th key={h} className="px-4 py-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-mv-border-soft align-top">
                <td className="px-4 py-3">
                  <Link href={`${basePath}/${item.slug}`} className="font-semibold text-mv-deep-navy hover:text-mv-journey-blue">{item.name}</Link>
                </td>
                <td className="px-4 py-3 text-foreground/80">{areaName.get(item.areaId) ?? pending}</td>
                <td className="px-4 py-3 text-foreground/80">{item.classLabel ?? pending}</td>
                <td className="px-4 py-3 text-foreground/80">{factValue(item, 'Loại hành trình') ?? pending}</td>
                <td className="px-4 py-3 text-foreground/80">{factValue(item, 'Số cabin') ?? (item.roomTypes.length === 0 ? 'Không ngủ đêm' : pending)}</td>
                <td className="px-4 py-3 text-foreground/80">{item.location.departure ?? pending}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function ShowroomAudiences({ editorial, items, basePath }: { editorial: ShowroomEditorial; items: ShowroomItem[]; basePath: string }) {
  if (editorial.audiences.length === 0) return null
  const bySlug = new Map(items.map((item) => [item.slug, item]))
  return (
    <section>
      <p className={EYEBROW}>Gợi ý</p>
      <h2 className={H2}>{editorial.audienceTitle}</h2>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {editorial.audiences.map((audience) => {
          const suggested = audience.suggestSlug ? bySlug.get(audience.suggestSlug) : undefined
          return (
            <div key={audience.title} className="flex flex-col rounded-2xl border border-mv-border-soft bg-white p-5 shadow-soft">
              <h3 className="font-display text-base font-bold text-mv-deep-navy">{audience.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-foreground/75">{audience.description}</p>
              {suggested && (
                <Link href={`${basePath}/${suggested.slug}`} className="mt-4 rounded-xl bg-mv-ice-blue px-3.5 py-2.5 text-sm hover:bg-mv-mist-blue">
                  <span className="block text-xs text-muted-foreground">Có thể xem</span>
                  <span className="font-semibold text-mv-journey-blue">{suggested.name}</span>
                  {audience.suggestReason && <span className="block text-xs text-foreground/70">{audience.suggestReason}</span>}
                </Link>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function ShowroomSteps({ editorial }: { editorial: ShowroomEditorial }) {
  return (
    <section className="rounded-3xl bg-gradient-to-br from-mv-ice-blue to-mv-mist-blue p-6 sm:p-10">
      <p className={EYEBROW}>Đặt qua Minh Việt</p>
      <h2 className={H2}>Các bước nhận báo giá</h2>
      <ol className={`mt-8 grid gap-5 sm:grid-cols-2 ${editorial.steps.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {editorial.steps.map((step, index) => (
          <li key={step.title} className="rounded-2xl bg-white p-5 shadow-soft">
            <span className="flex size-9 items-center justify-center rounded-full bg-mv-journey-blue font-display font-bold text-white">{index + 1}</span>
            <h3 className="mt-4 font-semibold text-mv-deep-navy">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground/75">{step.description}</p>
          </li>
        ))}
      </ol>
      <a href="#bao-gia" className="mt-8 inline-flex h-12 items-center rounded-full bg-mv-journey-blue px-6 text-sm font-semibold text-white hover:bg-royal">
        Gửi yêu cầu báo giá
      </a>
    </section>
  )
}

export function ShowroomFaq({ editorial }: { editorial: ShowroomEditorial }) {
  if (editorial.faqs.length === 0) return null
  return (
    <section>
      <p className={EYEBROW}>Hỏi đáp</p>
      <h2 className={H2}>Câu hỏi thường gặp</h2>
      <div className="mt-6 divide-y divide-mv-border-soft rounded-2xl border border-mv-border-soft bg-white">
        {editorial.faqs.map((faq) => (
          <details key={faq.question} className="group px-5 py-4 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-mv-deep-navy [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown className="size-5 shrink-0 text-mv-journey-blue transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
