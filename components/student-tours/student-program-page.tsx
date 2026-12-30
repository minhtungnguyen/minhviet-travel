import { groupScheduleByDay } from '@/lib/student-tours/schedule-days'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Check, ChevronRight, Clock, Download, MapPin, Users } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SiteChrome } from '@/components/site/site-chrome'
import { Reveal } from '@/components/mv/reveal'
import { StudentConsultationForm } from '@/components/student-tours/student-consultation-form'
import { DecoDefs, DecoSet } from '@/components/student-tours/deco-icons'
import { LEVEL_STYLES, ProgramChip, TONE_HEX } from '@/components/student-tours/program-card'
import { getStudentTours } from '@/lib/student-tours/programs-public'
import { STUDENT_TOURS_PATH } from '@/lib/student-tours/student-tours-content'
import { findStudentProgram } from '@/lib/student-tours/find-program'
import { STUDENT_LEAD_TAGS } from '@/lib/student-tours/student-tours-meta'
import { cn } from '@/lib/utils'

/** Trang riêng của một chương trình mẫu: /tour-hoc-sinh-sinh-vien/<slug>. Nội dung từ CMS. */

/** Khối ngày dùng một màu thương hiệu (xanh navy, số ngày vàng); mỗi ngày tách khối riêng. */
const DAY_COLORS = ['#0B1F5C']
export async function StudentProgramPage({ slug }: { slug: string }) {
  const c = await getStudentTours()
  const found = findStudentProgram(c, slug)
  if (!found) notFound()
  const { program: p, level } = found
  const st = LEVEL_STYLES[level.theme]
  const accent = TONE_HEX[p.tone]
  const siblings = c.programs.items.filter((o) => o.published && o.level === p.level && o.slug !== p.slug)
  const days = groupScheduleByDay(p.schedule)
  const kindLabel = p.coverKind === 'real' ? c.levels.realPhotoLabel : p.coverKind === 'illustration' ? c.levels.illustrationLabel : ''

  return (
    <SiteChrome>
      <DecoDefs />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0B1F5C] text-white">
        {p.coverKind !== 'none' && p.cover.src ? (
          <Image src={p.cover.src} alt={p.cover.alt} fill priority sizes="100vw" className="object-cover opacity-55" />
        ) : (
          <div className={cn('absolute inset-0 bg-gradient-to-br', st.fallback)} aria-hidden />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F5C] via-[#0B1F5C]/80 to-transparent" />
        {p.coverKind !== 'none' && p.cover.src && p.cover.credit && (
          <p className="absolute bottom-2 right-3 z-10 text-[10px] text-white/70">Ảnh bìa: {p.cover.credit}</p>
        )}
        <DecoSet show={c.decor.hero} items={[{ name: st.decos[0].name, pos: { right: '5%', top: 120 }, size: 120, delay: 0.3, desktopOnly: true }]} />
        <div className="container-mv relative z-10 pb-14 pt-32 lg:pb-20 lg:pt-48">
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs text-white/75">
              <li>
                <Link href="/" className="hover:text-white">
                  Trang chủ
                </Link>
              </li>
              <ChevronRight className="size-3.5" aria-hidden />
              <li>
                <Link href={STUDENT_TOURS_PATH} className="hover:text-white">
                  Tour học sinh, sinh viên
                </Link>
              </li>
              <ChevronRight className="size-3.5" aria-hidden />
              <li className="font-medium text-white" aria-current="page">
                {p.title}
              </li>
            </ol>
          </nav>
          <span className={cn('inline-block rounded-xl px-3.5 py-2 text-sm font-extrabold text-white', st.badge)}>
            {level.icon} {level.badge}
          </span>
          <h1 className="mt-4 max-w-3xl text-balance font-heading text-4xl font-extrabold leading-tight md:text-5xl">{p.title}</h1>
          {p.subtitle && <p className="mt-2 text-xl font-semibold text-mv-gold">{p.subtitle}</p>}
          <ul className="mt-6 flex flex-wrap gap-2.5 text-sm font-semibold">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5">
              <Users className="size-4" /> {p.grades}
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5">
              <Clock className="size-4" /> {p.duration}
            </li>
            {p.route && (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5">
                <MapPin className="size-4" /> {p.route}
              </li>
            )}
            {p.tags.map((t) => (
              <li key={t.label} className="rounded-full px-3.5 py-1.5" style={{ background: TONE_HEX[t.tone] }}>
                {t.label}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#tu-van" className="inline-flex items-center gap-2 rounded-2xl bg-mv-gold px-6 py-3.5 font-bold text-mv-deep-navy shadow-lg hover:brightness-105">
              Nhận đề xuất cho trường
            </a>
            {p.posterUrl && (
              <a
                href={p.posterUrl}
                download
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-white/50 px-6 py-3 font-bold text-white hover:bg-white/10"
              >
                <Download className="size-4" /> Tải tờ giới thiệu
              </a>
            )}
          </div>
          {kindLabel && <p className="mt-6 text-[11px] text-white/65">Ảnh đầu trang: {kindLabel.toLowerCase()}.</p>}
        </div>
      </section>

      {/* Giới thiệu + điểm nhấn */}
      <section className="relative overflow-hidden bg-white py-14 md:py-20">
        <div className="container-mv grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <h2 className="font-heading text-2xl font-extrabold text-mv-deep-navy md:text-3xl">Giới thiệu chương trình</h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-700">{p.summary}</p>
            {p.highlights.length > 0 && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {p.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2.5 rounded-2xl p-4 font-semibold text-mv-deep-navy" style={{ background: `${accent}14` }}>
                    <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: accent }} />
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
          {p.goals.length > 0 && (
            <Reveal delay={100} className="rounded-3xl bg-gradient-to-br from-indigo-50 to-white p-6 ring-1 ring-indigo-100 md:p-8">
              <h2 className="font-heading text-xl font-extrabold text-mv-deep-navy">🎯 Mục tiêu giáo dục</h2>
              <ul className="mt-4 space-y-3">
                {p.goals.map((g) => (
                  <li key={g} className="flex gap-2.5 text-slate-700">
                    <Check className="mt-0.5 size-5 shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                    {g}
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>
      </section>

      {/* Lịch trình: mỗi ngày một khối riêng, số ngày lớn bên trái */}
      {days.length > 0 && (
        <section className="relative overflow-hidden bg-slate-50 py-14 md:py-20">
          <DecoSet show={c.decor.day} items={[{ name: 'bus', pos: { right: '4%', top: 30 }, size: 110, rotate: -4, desktopOnly: true }]} />
          <div className="container-mv relative z-10 max-w-4xl">
            <h2 className="font-heading text-2xl font-extrabold text-mv-deep-navy md:text-3xl">Lịch trình chi tiết</h2>
            {days.length > 1 && (
              <p className="mt-2 text-mv-slate">
                {days.length} ngày · {p.schedule.length} hoạt động
              </p>
            )}
            <div className="mt-8 space-y-6">
              {days.map((d, di) => {
                const color = DAY_COLORS[di % DAY_COLORS.length] ?? accent
                const first = d.steps[0]?.time
                const last = d.steps[d.steps.length - 1]?.time
                return (
                  <Reveal key={di} delay={di * 80} className="overflow-hidden rounded-3xl bg-white shadow-[0_10px_30px_-12px_rgba(11,31,92,0.25)] md:grid md:grid-cols-[150px_1fr]">
                    <div className="flex items-center gap-3 px-5 py-4 text-white md:flex-col md:justify-center md:gap-1 md:py-8 md:text-center" style={{ background: color }}>
                      {d.day !== null ? (
                        <>
                          <span className="text-xs font-bold uppercase tracking-[0.2em] text-white/85">Ngày</span>
                          <span className="font-heading text-4xl font-extrabold leading-none text-mv-gold md:text-6xl">{String(d.day).padStart(2, '0')}</span>
                        </>
                      ) : (
                        <span className="font-heading text-lg font-extrabold leading-tight">Trong ngày</span>
                      )}
                      {first && last && first !== last && (
                        <span className="ml-auto rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold md:ml-0 md:mt-2">
                          {first.split(/\s/)[0]} – {last.split(/\s/)[0]}
                        </span>
                      )}
                    </div>
                    <ol className="divide-y divide-slate-100 px-5 py-2 md:px-7">
                      {d.steps.map((s) => (
                        <li key={`${s.time}-${s.title}`} className="grid grid-cols-[78px_1fr] gap-4 py-4 md:grid-cols-[110px_1fr]">
                          <span className="pt-0.5 font-heading text-base font-extrabold tabular-nums md:text-lg" style={{ color }}>
                            {s.time}
                          </span>
                          <div>
                            <p className="font-bold text-mv-deep-navy">{s.title}</p>
                            {s.description && <p className="mt-1 text-sm leading-relaxed text-mv-slate">{s.description}</p>}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Ảnh + dịch vụ */}
      {(p.gallery.length > 0 || p.services.length > 0) && (
        <section className="bg-white py-14 md:py-20">
          <div className="container-mv grid gap-10 lg:grid-cols-[1.4fr_1fr]">
            {p.gallery.length > 0 && (
              <div>
                <h2 className="font-heading text-2xl font-extrabold text-mv-deep-navy">Điểm nhấn trải nghiệm</h2>
                <PhotoGallery
                  photos={viewerPhotos(p.gallery.map((img) => ({ ...img, caption: img.credit ? `${img.alt} · Ảnh: ${img.credit}` : undefined })), p.title)}
                  title={p.title}
                >
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {p.gallery.map((img, i) => (
                    <PhotoTrigger key={img.src} index={i} label={img.alt} className="aspect-[4/3] rounded-2xl">
                      <Image src={img.src} alt={img.alt} fill sizes="(min-width: 1024px) 28vw, 50vw" className="object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 text-xs font-semibold text-white">
                        {img.alt}
                        {img.credit && <span className="mt-0.5 block text-[10px] font-normal text-white/75">Ảnh: {img.credit}</span>}
                      </span>
                    </PhotoTrigger>
                  ))}
                </div>
                </PhotoGallery>
              </div>
            )}
            {p.services.length > 0 && (
              <div className="rounded-3xl bg-[#F6F8FF] p-6 md:p-8">
                <h2 className="font-heading text-xl font-extrabold text-mv-deep-navy">🧳 Dịch vụ dự kiến</h2>
                <ul className="mt-4 space-y-2.5">
                  {p.services.map((sv) => (
                    <li key={sv} className="flex gap-2.5 text-slate-700">
                      <Check className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" />
                      {sv}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 rounded-2xl bg-white p-4 text-sm font-semibold text-mv-deep-navy ring-1 ring-slate-200">
                  💬 Báo giá theo đoàn: tùy số học sinh, tuyến và dịch vụ nhà trường chọn.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Chương trình khác cùng chặng */}
      {siblings.length > 0 && (
        <section className="border-t border-slate-200 bg-white py-12">
          <div className="container-mv">
            <p className="font-heading text-lg font-extrabold text-mv-deep-navy">Chương trình khác cho {level.name}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {siblings.map((o) => (
                <ProgramChip key={o.slug} program={o} />
              ))}
            </div>
            <Link href={`${STUDENT_TOURS_PATH}#${level.id}`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-mv-journey-blue hover:underline">
              <ArrowLeft className="size-4" /> Xem toàn bộ lộ trình
            </Link>
          </div>
        </section>
      )}

      {/* Form */}
      <section id="tu-van" className="relative scroll-mt-28 overflow-hidden bg-mv-deep-navy py-16 md:py-20">
        <div className="container-mv relative z-10 mx-auto max-w-2xl">
          <div className="text-center text-white">
            <h2 className="text-balance font-heading text-3xl font-extrabold">{c.consult.title}</h2>
            <p className="mt-3 text-white/85">Chương trình quan tâm: {p.title}. {c.consult.description}</p>
          </div>
          <div className="mt-8 rounded-3xl bg-white p-2 shadow-2xl">
            <StudentConsultationForm
              form={c.consult.form}
              programOptions={c.consult.serviceOptions}
              tags={STUDENT_LEAD_TAGS}
              aiContext={`Chương trình quan tâm: ${p.title} (${level.name}, ${p.duration})`}
            />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
