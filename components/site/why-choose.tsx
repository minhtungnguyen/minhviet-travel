import { Briefcase, Clock, Headset, Users, type LucideIcon } from 'lucide-react'
import { formatVerifiedStat } from '@/components/homepage/verified-stat'
import type { VerifiedStat } from '@/types/cms'

const ICONS: LucideIcon[] = [Clock, Briefcase, Users, Headset]

/**
 * About page "Vì sao chọn Minh Việt". Heading and text: Admin → Nội dung
 * trang → Giới thiệu → whyChoose. Numbers: the same tiles as the homepage
 * (Trang chủ → "Dải số liệu & đối tác" + the founding year), so the two
 * pages can never disagree. Printed in final form, no count-up (brief item 03).
 */
export function WhyChoose({
  content,
  stats,
}: {
  content: { eyebrow: string; title: string; description: string }
  stats: VerifiedStat[]
}) {
  return (
    <section className="bg-mv-cream py-20 lg:py-24">
      <div className="container-mv">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <div>
            <p className="eyebrow flex items-center gap-3 text-[11px] font-semibold text-mv-gold-deep">
              <span className="h-px w-8 divider-mv-gold" />
              {content.eyebrow}
            </p>
            <h2 className="mt-5 text-balance font-display text-3xl font-bold leading-[1.1] tracking-tight text-mv-deep-navy sm:text-4xl lg:text-[2.75rem]">
              {content.title}
            </h2>
            <p className="mt-5 max-w-md text-pretty leading-relaxed text-mv-slate">{content.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4">
            {stats.map((s, i) => {
              const Icon = ICONS[i % ICONS.length]
              const { main, suffix } = formatVerifiedStat(s)
              return (
                <div key={s.id} title={`Nguồn: ${s.source} · ${s.asOf}`} className="group border-t border-mv-border-soft pt-5">
                  <Icon className="size-5 text-mv-gold transition-transform duration-500 group-hover:scale-125" strokeWidth={1.5} aria-hidden />
                  <p className="mt-4 whitespace-nowrap text-3xl font-extrabold tracking-tight text-mv-brand-blue lg:text-4xl">
                    {main}
                    {suffix}
                  </p>
                  <p className="mt-1 text-sm text-mv-slate">{s.label}</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
