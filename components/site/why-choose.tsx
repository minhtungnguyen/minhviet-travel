'use client'

import { useEffect, useRef, useState } from 'react'
import { whyStats } from '@/lib/site-data'
import { CountUp } from '@/components/mv/count-up'
import { cn } from '@/lib/utils'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { yearOf } from '@/lib/site-info/site-info'

export function WhyChoose() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const { stats, company } = useSiteInfo()
  const foundedYear = yearOf(company.foundedDate)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.25 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <section className="bg-mv-cream py-20 lg:py-24">
      <div className="container-mv" ref={ref}>
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <div>
            <p className="eyebrow flex items-center gap-3 text-[11px] font-semibold text-mv-gold-deep">
              <span className="h-px w-8 divider-mv-gold" />
              Vì sao chọn Minh Việt
            </p>
            <h2 className="mt-5 text-balance font-display text-3xl font-bold leading-[1.1] tracking-tight text-mv-deep-navy sm:text-4xl lg:text-[2.75rem]">
              Hơn {stats.enterpriseClients} doanh nghiệp đã chọn đi cùng Minh Việt
            </h2>
            <p className="mt-5 max-w-md text-pretty leading-relaxed text-mv-slate">
              Chúng tôi làm du lịch theo cách của người làm dịch vụ lâu năm: nghe
              kỹ nhu cầu, lên chương trình cẩn thận và có mặt khi đoàn cần.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4">
            {whyStats.map((s, i) => {
              const Icon = s.icon
              return (
                <div
                  key={s.label}
                  title={`Nguồn: ${s.source} · ${s.asOf}`}
                  className={cn(
                    'group border-t border-mv-border-soft pt-5 transition-all duration-700',
                    visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
                  )}
                  style={{ transitionDelay: `${i * 90}ms` }}
                >
                  <Icon
                    className="size-5 text-mv-gold transition-transform duration-500 group-hover:scale-125"
                    strokeWidth={1.5}
                    aria-hidden
                  />
                  <p className="mt-4 text-4xl font-extrabold tracking-tight text-mv-brand-blue lg:text-5xl">
                    {s.statKey === 'foundedYear' ? (
                      foundedYear || s.value
                    ) : (
                      <CountUp value={stats[s.statKey] ?? s.value} suffix={s.suffix} separator />
                    )}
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
