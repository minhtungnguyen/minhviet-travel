'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { CalendarClock, ChevronDown, MapPin, MessageCircle, Search, Stamp, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { VisaCatalogCountry, VisaCatalogRegion } from '@/lib/visa/visa-catalog'

/** Bright gradient per region for countries without a photo. */
const REGION_TINT: Record<VisaCatalogRegion, string> = {
  'dong-a': 'from-[#ff7a59] via-[#ff9f43] to-[#ffd166]',
  'chau-au': 'from-[#3a86ff] via-[#5e60ce] to-[#9d4edd]',
  'chau-my': 'from-[#06d6a0] via-[#1b9aaa] to-[#3a86ff]',
  'chau-dai-duong': 'from-[#00b4d8] via-[#48cae4] to-[#90e0ef]',
  'trung-dong': 'from-[#f77f00] via-[#fcbf49] to-[#eae2b7]',
  'dong-nam-a-nam-a': 'from-[#2ec4b6] via-[#80ed99] to-[#ffd166]',
  'chau-phi': 'from-[#e76f51] via-[#f4a261] to-[#e9c46a]',
}

const INITIAL_COUNT = 9

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

/**
 * Filterable catalogue of every visa Minh Việt handles. Every card is in
 * the server HTML (filtering only hides cards), so search engines see the
 * whole list. No prices: each card asks for a quote.
 */
export function VisaCatalogSection({
  countries,
  regions,
  quoteHref,
}: {
  countries: VisaCatalogCountry[]
  regions: { id: VisaCatalogRegion; label: string }[]
  quoteHref: string
}) {
  const [region, setRegion] = useState<VisaCatalogRegion | 'all'>('all')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)

  const visibleIds = useMemo(() => {
    const q = normalize(query.trim())
    return new Set(
      countries
        .filter((c) => region === 'all' || c.region === region)
        .filter((c) => !q || normalize([c.country, ...c.services.map((s) => s.name)].join(' ')).includes(q))
        .map((c) => c.id),
    )
  }, [countries, region, query])

  /** Unfiltered view starts with the first 9 countries; every card stays in the HTML. */
  const isCollapsed = !expanded && region === 'all' && !query.trim()
  const shownIds = isCollapsed ? new Set(countries.slice(0, INITIAL_COUNT).map((c) => c.id)) : visibleIds

  const chip = (active: boolean) =>
    cn(
      'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition',
      active ? 'bg-mv-ticket-orange text-white shadow-[0_8px_20px_-8px_rgb(232_99_10/0.6)]' : 'bg-white text-mv-brand-blue ring-1 ring-mv-border-soft hover:ring-mv-sky-cyan',
    )

  return (
    <section id="tat-ca-visa" className="section-py-lg scroll-mt-40 bg-gradient-to-b from-[#f0f9ff] via-white to-[#fff8ef]">
      <div className="container-mv">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">Hơn 30 quốc gia và vùng lãnh thổ</p>
            <h2 className="mt-2 font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">Tất cả visa Minh Việt nhận làm</h2>
            <p className="mt-3 text-base leading-relaxed text-mv-slate sm:text-lg">
              Visa dán, e-visa, du lịch, công tác, thăm thân, gia hạn. Chọn khu vực hoặc gõ tên nước, rồi bấm nhận báo giá cho hồ sơ của bạn.
            </p>
          </div>
          <label className="relative w-full lg:max-w-xs">
            <span className="sr-only">Tìm theo tên nước</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-mv-slate" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm nước, ví dụ: Dubai"
              className="w-full rounded-full border border-mv-border-soft bg-white py-3 pl-12 pr-4 text-base text-mv-deep-navy shadow-sm outline-none transition focus:border-mv-sky-cyan focus:ring-4 focus:ring-mv-sky-cyan/20"
            />
          </label>
        </div>

        <div className="-mx-4 mt-8 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Lọc theo khu vực">
          <button type="button" className={chip(region === 'all')} aria-pressed={region === 'all'} onClick={() => setRegion('all')}>
            Tất cả ({countries.length})
          </button>
          {regions.map((r) => (
            <button key={r.id} type="button" className={chip(region === r.id)} aria-pressed={region === r.id} onClick={() => setRegion(r.id)}>
              {r.label}
            </button>
          ))}
        </div>

        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {countries.map((c) => (
            <li key={c.id} id={`tat-ca-${c.id}`} hidden={!shownIds.has(c.id)} className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-mv-border-soft transition hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgb(22_119_210/0.45)]">
              <div className={cn('relative h-32 overflow-hidden', !c.image && cn('bg-gradient-to-br', REGION_TINT[c.region]))}>
                {c.image ? (
                  <Image src={c.image.src} alt={c.image.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                ) : (
                  <div aria-hidden className="absolute inset-0">
                    <div className="absolute -right-8 -top-10 size-40 rounded-full bg-white/25" />
                    <div className="absolute -bottom-12 left-6 size-32 rounded-full bg-white/20" />
                    <Stamp className="absolute right-5 top-4 size-10 rotate-12 text-white/70" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                  <h3 className="font-display text-xl font-bold text-white drop-shadow">{c.country}</h3>
                  {c.isEvisa && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-mv-ticket-orange">
                      <Zap className="size-3.5" aria-hidden />
                      E-visa
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <ul className="space-y-3">
                  {c.services.map((s) => (
                    <li key={s.name} className="text-sm">
                      <span className="block font-semibold text-mv-deep-navy">{s.name}</span>
                      {s.stay && <span className="mt-0.5 block leading-relaxed text-mv-slate">{s.stay}</span>}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 space-y-1.5 border-t border-dashed border-mv-border-soft pt-4 text-sm text-mv-slate">
                  {c.processing && (
                    <p className="flex items-start gap-2">
                      <CalendarClock className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
                      Xét duyệt dự kiến: {c.processing}
                    </p>
                  )}
                  {c.apply && (
                    <p className="flex items-start gap-2">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
                      {c.apply}
                    </p>
                  )}
                </div>
                <a
                  href={quoteHref}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-mv-ice-blue px-4 py-2.5 text-sm font-semibold text-mv-brand-blue transition group-hover:bg-mv-ticket-orange group-hover:text-white"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  Nhận báo giá visa {c.country.split(' (')[0]}
                </a>
              </div>
            </li>
          ))}
        </ul>

        {isCollapsed && countries.length > INITIAL_COUNT && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-2 rounded-full bg-mv-ticket-orange px-6 py-3.5 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgb(232_99_10/0.55)] transition hover:-translate-y-0.5 hover:bg-[#d4570a]"
            >
              Xem thêm {countries.length - INITIAL_COUNT} quốc gia
              <ChevronDown className="size-5" aria-hidden />
            </button>
          </div>
        )}

        {visibleIds.size === 0 && (
          <p className="mt-8 rounded-2xl bg-white px-5 py-4 text-center text-mv-slate ring-1 ring-mv-border-soft">
            Chưa thấy nước bạn cần? Gửi yêu cầu, chuyên viên sẽ kiểm tra và báo lại cho bạn.
          </p>
        )}
        <p className="mt-6 text-sm text-mv-slate">
          Thời gian xét duyệt là dự kiến, không tính thứ Bảy, Chủ nhật, ngày lễ và tùy cơ quan lãnh sự. Quyết định cấp visa thuộc về cơ quan lãnh sự.
        </p>
      </div>
    </section>
  )
}
