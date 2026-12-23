import Link from 'next/link'
import { ArrowRight, ChevronRight, Clock, Mail, Quote } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { Reveal } from '@/components/mv/reveal'
import { PromoSlot } from '@/components/promo/promo-slot'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import { StudentConsultationForm } from '@/components/student-tours/student-consultation-form'
import { LetterBlock } from '@/components/student-tours/letter-block'
import { LetterFloatingButton } from '@/components/student-tours/letter-floating-button'
import { LETTER_PATH } from '@/lib/student-tours/letter/model'
import { DecoDefs, DecoSet } from '@/components/student-tours/deco-icons'
import { ProgramCard, ProgramChip, LEVEL_STYLES, TONE_HEX } from '@/components/student-tours/program-card'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { menuParentOf } from '@/lib/site-menu/menu-breadcrumb'
import { programsByLevel, publishedProgramCount, STUDENT_TOURS_PATH } from '@/lib/student-tours/student-tours-content'
import { STUDENT_LEAD_TAGS } from '@/lib/student-tours/student-tours-meta'
import { cn } from '@/lib/utils'

/** Tiêu đề section: phần thường + phần nhấn màu. */
function Title({ text, accent, accentClass, className }: { text: string; accent?: string; accentClass: string; className?: string }) {
  return (
    <h2 className={cn('text-balance font-heading text-3xl font-extrabold leading-tight text-mv-deep-navy md:text-4xl', className)}>
      {text} {accent && <span className={accentClass}>{accent}</span>}
    </h2>
  )
}

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-block rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-mv-journey-blue', className)}>
      {children}
    </span>
  )
}

export async function StudentToursPage() {
  const [c, menu] = await Promise.all([getCmsPageContent('tour-hoc-sinh-sinh-vien'), getSiteMenu()])
  const parent = menuParentOf(menu, STUDENT_TOURS_PATH)
  const levels = programsByLevel(c)
  const levelList = c.levels.items.filter((l) => l.enabled)
  const programCount = publishedProgramCount(c)
  const [h0, h1, h2, h3, h4, h5] = c.hero.images
  const mosaic = [
    { img: h0, cls: 'col-span-3 row-span-2' },
    { img: h1, cls: 'col-span-3 row-span-1' },
    { img: h2, cls: 'col-span-3 row-span-2' },
    { img: h3, cls: 'col-span-2 row-span-2' },
    { img: h4, cls: 'col-span-1 row-span-2' },
    { img: h5, cls: 'col-span-3 row-span-1' },
  ].filter((m) => m.img)
  const labelPos = ['-left-3 top-8', '-right-2 top-1/2', 'left-6 -bottom-3']
  const levelLabels = c.levels

  const faqJsonLd =
    c.faq.items.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: c.faq.items.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
        }
      : null

  return (
    <SiteChrome>
      <DecoDefs />
      {faqJsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }} />}

      {/* ───── Hero ───── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B1F5C] via-[#1E3FA8] to-[#2F5BD8] text-white">
        <DecoSet
          show={c.decor.hero}
          items={[
            { name: 'plane', pos: { right: '45%', top: 230 }, size: 100, rotate: -10, desktopOnly: true },
            { name: 'spark', pos: { right: '3%', top: 110 }, size: 48, delay: 0.6 },
            { name: 'spark', pos: { left: '46%', bottom: 40 }, size: 34, delay: 1.2, desktopOnly: true },
          ]}
        />
        <div className="container-mv relative z-10 grid items-center gap-12 pb-16 pt-32 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-48">
          <div>
            <nav aria-label="Breadcrumb" className="mb-5">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs text-white/75">
                <li>
                  <Link href="/" className="hover:text-white">
                    Trang chủ
                  </Link>
                </li>
                {parent && (
                  <>
                    <ChevronRight className="size-3.5" aria-hidden />
                    <li>
                      <Link href={parent.href} className="hover:text-white">
                        {parent.label}
                      </Link>
                    </li>
                  </>
                )}
                <ChevronRight className="size-3.5" aria-hidden />
                <li className="font-medium text-white" aria-current="page">
                  Tour học sinh, sinh viên
                </li>
              </ol>
            </nav>
            <Eyebrow className="bg-white/15 text-white">{c.hero.eyebrow}</Eyebrow>
            <h1 className="mt-4 text-balance font-heading text-4xl font-extrabold leading-[1.08] md:text-5xl lg:text-[3.4rem]">
              {c.hero.title} <span className="block text-mv-gold">{c.hero.titleAccent}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/90">{c.hero.description}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={c.hero.primaryCta.href}
                className="inline-flex items-center gap-2 rounded-2xl bg-mv-gold px-6 py-3.5 font-bold text-mv-deep-navy shadow-lg transition hover:brightness-105"
              >
                {c.hero.primaryCta.label} <ArrowRight className="size-4" />
              </Link>
              <Link
                href={c.hero.secondaryCta.href}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-white/50 px-6 py-3 font-bold text-white transition hover:bg-white/10"
              >
                {c.hero.secondaryCta.label}
              </Link>
            </div>
            {c.letter.enabled && (
              <Link href={LETTER_PATH} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-mv-gold underline-offset-4 hover:underline">
                <Mail className="size-4" /> {c.letter.floatingLabel}
              </Link>
            )}
            {c.hero.stats.length > 0 && (
              <dl className="mt-9 flex flex-wrap gap-8">
                {c.hero.stats.map((s) => (
                  <div key={s.label}>
                    <dt className="sr-only">{s.label}</dt>
                    <dd className="font-heading text-3xl font-extrabold text-mv-gold">{s.value.replace('{n}', String(programCount))}</dd>
                    <dd className="text-sm text-white/80">{s.label}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div className="relative">
            <div className="grid -rotate-2 grid-cols-6 auto-rows-[64px] gap-2.5 md:auto-rows-[88px]">
              {mosaic.map(({ img, cls }, i) => (
                <div key={img!.src + i} className={cn('relative overflow-hidden rounded-2xl border-[3px] border-white/85 shadow-2xl', cls)}>
                  <Image src={img!.src} alt={img!.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" priority={i < 2} className="object-cover" />
                </div>
              ))}
            </div>
            {c.hero.floatingLabels.map((label, i) => (
              <span
                key={label}
                className={cn('absolute z-10 rounded-xl bg-white px-3 py-2 text-xs font-bold text-mv-deep-navy shadow-xl md:text-sm', labelPos[i])}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
        {c.hero.photoNote && <p className="container-mv relative z-10 pb-4 text-[11px] text-white/70">{c.hero.photoNote}</p>}
      </section>

      <PromoSlot placement="SERVICE_TOP" path={STUDENT_TOURS_PATH} />

      {/* ───── Bản đồ hành trình lớn lên ───── */}
      <section id="ban-do" className="relative scroll-mt-28 overflow-hidden bg-white py-16 md:py-24">
        <DecoSet
          show={c.decor.journey}
          items={[
            { name: 'compass', pos: { right: '4%', top: 40 }, size: 140, rotate: -12 },
            { name: 'bus', pos: { left: '2%', bottom: 24 }, size: 100, rotate: 6, delay: 0.8, desktopOnly: true },
          ]}
          dots={{ color: '#C7D2FE', pos: { right: '3%', bottom: 24 } }}
        />
        <div className="container-mv relative z-10">
          <Reveal>
            <Eyebrow>{c.journey.eyebrow}</Eyebrow>
            <Title className="mt-4" text={c.journey.title} accent={c.journey.titleAccent} accentClass="text-mv-journey-blue" />
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-mv-slate">{c.journey.description}</p>
          </Reveal>

          <div className="mt-10 pb-2">
            <div>
              <div className="relative grid [--lab:88px] md:[--lab:210px] grid-cols-[88px_repeat(var(--n),1fr)] md:grid-cols-[210px_repeat(var(--n),1fr)]" style={{ ['--n' as string]: levelList.length }}>
                <div />
                <div
                  aria-hidden
                  className="absolute top-5 h-1.5 rounded-full md:h-2 bg-gradient-to-r from-amber-500 via-emerald-500 via-50% to-violet-600 md:top-9"
                  style={{ left: `calc(var(--lab) + (100% - var(--lab)) / ${levelList.length * 2})`, right: `calc((100% - var(--lab)) / ${levelList.length * 2})` }}
                />
                {levelList.map((level) => {
                  const st = LEVEL_STYLES[level.theme]
                  return (
                    <a key={level.id} href={`#${level.id}`} className="group relative z-10 flex flex-col items-center px-2 text-center">
                      <span className={cn('grid size-11 place-items-center rounded-full text-xl md:size-16 md:text-2xl shadow-lg ring-4 ring-white transition group-hover:scale-110 md:size-[74px] md:text-3xl', st.dot)}>
                        {level.icon}
                      </span>
                      <span className="mt-2 font-heading text-xs font-extrabold text-mv-deep-navy md:mt-3 md:text-lg">{level.name}</span>
                      <span className="hidden text-xs text-mv-slate md:block md:text-sm">{level.ages}</span>
                      <span className={cn('mt-2 hidden rounded-full md:inline-block px-2.5 py-1 text-[11px] font-bold md:text-xs', st.verb)}>{level.verb}</span>
                    </a>
                  )
                })}
              </div>
              <div className="mt-6 grid grid-cols-[150px_repeat(var(--n),1fr)] gap-y-2.5 md:grid-cols-[210px_repeat(var(--n),1fr)]" style={{ ['--n' as string]: levelList.length }}>
                {c.journey.lines.map((line) => (
                  <div key={line.tone + line.name} className="contents">
                    <div className="flex items-center gap-1.5 pr-1 text-[10px] font-bold leading-tight text-mv-deep-navy md:gap-2 md:pr-2 md:text-sm">
                      <span className="size-3 shrink-0 rounded-full" style={{ background: TONE_HEX[line.tone] }} />
                      {line.name}
                    </div>
                    {levelList.map((level, i) => (
                      <div key={level.id} className="flex items-center px-1 md:px-2.5">
                        <span
                          className="h-3 w-full rounded-full md:h-4"
                          style={{ background: TONE_HEX[line.tone], opacity: Math.max(0.1, (line.intensity[i] ?? 0) / 100) }}
                          title={`${line.name} · ${level.name}: ${line.intensity[i] ?? 0}%`}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          {c.journey.legend && <p className="mt-4 text-sm text-mv-slate">{c.journey.legend}</p>}
        </div>
      </section>

      {/* ───── Các chặng cấp học ───── */}
      {levels.map(({ level, featured, more }) => {
        const st = LEVEL_STYLES[level.theme]
        return (
          <section key={level.id} id={level.id} className={cn('relative scroll-mt-28 overflow-hidden py-16 md:py-20', st.bg)}>
            <DecoSet show={c.decor.levels} items={st.decos} dots={{ color: st.dots, pos: { right: '3%', bottom: 20 } }} />
            <div className="container-mv relative z-10">
              <Reveal>
                <span className={cn('inline-block rounded-xl px-3.5 py-2 text-sm font-extrabold text-white', st.badge)}>
                  {level.icon} {level.badge}
                </span>
                <Title className="mt-4" text={level.title} accent={level.titleAccent} accentClass={st.accent} />
                <p className="mt-3 max-w-2xl text-lg leading-relaxed text-mv-slate">{level.description}</p>
              </Reveal>

              {featured.length > 0 && (
                <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:[grid-template-columns:repeat(auto-fill,minmax(180px,1fr))]">
                  {featured.map((p, i) => (
                    <ProgramCard key={p.slug} program={p} labels={levelLabels} wide={i === 0} />
                  ))}
                </div>
              )}

              {featured.some((p) => p.coverKind !== 'none' && p.cover.src && p.cover.credit) && (
                <p className="mt-3 text-[11px] leading-relaxed text-mv-slate/80">
                  Nguồn ảnh:{' '}
                  {featured
                    .filter((p) => p.coverKind !== 'none' && p.cover.src && p.cover.credit)
                    .map((p) => `${p.title}: ${p.cover.credit}`)
                    .join(' · ')}
                </p>
              )}

              {more.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-sm font-bold text-mv-deep-navy">{c.levels.moreLabel}:</span>
                  {more.map((p) => (
                    <ProgramChip key={p.slug} program={p} />
                  ))}
                </div>
              )}

              {level.comingSoon.length > 0 && (
                <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
                  {level.comingSoon.map((item) => (
                    <div key={item.label} className="rounded-3xl border-2 border-dashed border-violet-300 bg-white/80 p-6 text-center">
                      <span className="text-4xl" aria-hidden>
                        {item.icon}
                      </span>
                      <p className="mt-2 font-bold text-violet-900">{item.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )
      })}

      {/* ───── STEM ───── */}
      {c.stem.items.length > 0 && (
        <section className="relative overflow-hidden bg-[radial-gradient(circle_at_20%_10%,#1d2b6b,#070d2b_70%)] py-16 text-white md:py-24">
          <div aria-hidden className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(#7dd3fc_1px,transparent_1px),linear-gradient(90deg,#7dd3fc_1px,transparent_1px)] [background-size:48px_48px]" />
          <DecoSet
            show={c.decor.stem}
            items={[
              { name: 'rocket', pos: { right: '3%', top: 30 }, size: 140, rotate: 18 },
              { name: 'atom', pos: { left: '2%', bottom: 30 }, size: 130, delay: 0.6 },
              { name: 'robot', pos: { left: '38%', top: 36 }, size: 80, rotate: -8, delay: 1.2, desktopOnly: true },
            ]}
          />
          <div className="container-mv relative z-10 grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
            <Reveal>
              <Eyebrow className="bg-sky-300/15 text-sky-300">{c.stem.eyebrow}</Eyebrow>
              <h2 className="mt-4 text-balance font-heading text-3xl font-extrabold leading-tight md:text-4xl">
                {c.stem.title} {c.stem.titleAccent && <span className="text-sky-300">{c.stem.titleAccent}</span>}
              </h2>
              <p className="mt-3 text-lg leading-relaxed text-indigo-200">{c.stem.description}</p>
            </Reveal>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {c.stem.items.map((item, i) => (
                <Reveal key={item.title} delay={i * 80} className="rounded-2xl border border-sky-300/35 bg-white/5 p-5 backdrop-blur-sm">
                  <span className="text-3xl" aria-hidden>
                    {item.icon}
                  </span>
                  <p className="mt-2 font-bold">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-indigo-200">{item.description}</p>
                  <span
                    className={cn(
                      'mt-3 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold',
                      item.status === 'done' && 'bg-emerald-900 text-emerald-300',
                      item.status === 'sample' && 'bg-sky-900 text-sky-200',
                      item.status === 'pending' && 'bg-amber-900 text-amber-200',
                    )}
                  >
                    {c.stem.statusLabels[item.status]}
                  </span>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───── Một ngày trải nghiệm ───── */}
      {c.day.steps.length > 0 && (
        <section className="relative overflow-hidden bg-slate-50 py-16 md:py-24">
          <DecoSet
            show={c.decor.day}
            items={[
              { name: 'bus', pos: { right: '4%', top: 40 }, size: 120, rotate: -4 },
              { name: 'sun', pos: { left: '2%', bottom: 30 }, size: 100, delay: 0.7, desktopOnly: true },
            ]}
          />
          <div className="container-mv relative z-10">
            <Reveal className="text-center">
              <Eyebrow>{c.day.eyebrow}</Eyebrow>
              <Title className="mt-4" text={c.day.title} accentClass="" />
              {c.day.description && <p className="mx-auto mt-3 max-w-2xl text-mv-slate">{c.day.description}</p>}
            </Reveal>
            <ol className="relative mt-12 grid gap-6 md:grid-cols-5 md:gap-4">
              <span aria-hidden className="absolute left-[10%] right-[10%] top-8 hidden h-1 rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-violet-500 md:block" />
              {c.day.steps.map((step, i) => (
                <Reveal as="li" key={step.title} delay={i * 100} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
                  <span className="relative z-10 grid size-16 shrink-0 place-items-center rounded-full bg-white text-3xl shadow-lg ring-4 ring-sky-100">{step.icon}</span>
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-mv-deep-navy px-2.5 py-0.5 text-xs font-bold text-white md:mt-3">
                      <Clock className="size-3" /> {step.time}
                    </span>
                    <p className="mt-2 font-heading text-lg font-bold text-mv-deep-navy">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-mv-slate">{step.description}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ───── Nhà trường nhận được gì ───── */}
      {c.benefits.items.length > 0 && (
        <section className="relative overflow-hidden bg-white py-16 md:py-24">
          <DecoSet
            show={c.decor.benefits}
            items={[
              { name: 'camera', pos: { right: '4%', top: 40 }, size: 110, rotate: 10 },
              { name: 'book', pos: { left: '1%', bottom: 20 }, size: 90, rotate: -10, delay: 0.6, desktopOnly: true },
            ]}
            dots={{ color: '#BFDBFE', pos: { right: '16%', bottom: 30 } }}
          />
          <div className="container-mv relative z-10">
            <Reveal>
              <Eyebrow>{c.benefits.eyebrow}</Eyebrow>
              <Title className="mt-4" text={c.benefits.title} accent={c.benefits.titleAccent} accentClass="text-mv-journey-blue" />
            </Reveal>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {c.benefits.items.map((b, i) => (
                <Reveal key={b.title} delay={i * 80} className="rounded-3xl border border-slate-200 bg-gradient-to-b from-[#F8FAFF] to-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                  <span className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-2xl" aria-hidden>
                    {b.icon}
                  </span>
                  <p className="mt-4 font-heading text-lg font-bold text-mv-deep-navy">{b.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">{b.description}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───── An tâm 3 lớp ───── */}
      {c.safety.layers.length > 0 && (
        <section className="relative overflow-hidden bg-slate-50 py-16 md:py-24">
          <DecoSet
            show={c.decor.safety}
            items={[
              { name: 'shield', pos: { right: '4%', top: 36 }, size: 140, rotate: 6 },
              { name: 'heart', pos: { left: '1%', bottom: 24 }, size: 80, rotate: -10, delay: 0.6, desktopOnly: true },
            ]}
          />
          <div className="container-mv relative z-10">
            <Reveal>
              <Eyebrow className="bg-amber-200 text-amber-900">{c.safety.eyebrow}</Eyebrow>
              <Title className="mt-4" text={c.safety.title} accent={c.safety.titleAccent} accentClass="text-mv-journey-blue" />
              {c.safety.description && <p className="mt-3 max-w-2xl text-lg text-mv-slate">{c.safety.description}</p>}
            </Reveal>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {c.safety.layers.map((layer, i) => (
                <Reveal
                  key={layer.title}
                  delay={i * 100}
                  className={cn(
                    'rounded-3xl border-t-[6px] bg-white p-6 shadow-[0_10px_30px_rgba(2,6,23,0.06)]',
                    ['border-mv-journey-blue', 'border-emerald-500', 'border-red-500', 'border-amber-500'][i % 4],
                  )}
                >
                  <p className="font-heading text-lg font-bold text-mv-deep-navy">
                    <span aria-hidden>{layer.icon}</span> {layer.title}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700">
                    {layer.points.map((pt) => (
                      <li key={pt} className="flex gap-2">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-mv-gold" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </div>
            {c.safety.pledge.enabled && c.safety.pledge.quote && (
              <Reveal className="mt-10">
                <figure className="relative mx-auto max-w-3xl rounded-3xl bg-mv-deep-navy p-8 text-white shadow-xl md:p-10">
                  <Quote className="absolute -top-5 left-8 size-10 rounded-full bg-mv-gold p-2 text-mv-deep-navy" aria-hidden />
                  <blockquote className="text-lg leading-relaxed md:text-xl">“{c.safety.pledge.quote}”</blockquote>
                  {c.safety.pledge.name && (
                    <figcaption className="mt-5 text-sm">
                      <span className="font-bold text-mv-gold">{c.safety.pledge.name}</span>
                      {c.safety.pledge.role && <span className="text-white/75"> · {c.safety.pledge.role}</span>}
                    </figcaption>
                  )}
                </figure>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {/* ───── Thư ngỏ gửi nhà trường ───── */}
      <LetterBlock letter={c.letter} programCount={publishedProgramCount(c)} />

      {/* ───── Ảnh thực tế ───── */}
      {c.gallery.images.length > 0 && (
        <section className="bg-white py-16 md:py-24">
          <div className="container-mv">
            <Reveal>
              <Eyebrow>{c.gallery.eyebrow}</Eyebrow>
              <Title className="mt-4" text={c.gallery.title} accentClass="" />
              {c.gallery.description && <p className="mt-3 text-mv-slate">{c.gallery.description}</p>}
            </Reveal>
            <div className="mt-8 grid grid-flow-row-dense auto-rows-[140px] grid-cols-2 gap-3 md:auto-rows-[190px] md:grid-cols-4">
              {c.gallery.images.map((img, i) => (
                <div
                  key={img.src}
                  className={cn('group relative overflow-hidden rounded-2xl', i === 0 && 'col-span-2 row-span-2')}
                >
                  <Image src={img.src} alt={img.alt} fill sizes="(min-width: 1024px) 40vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───── Pháp lý ───── */}
      {c.legal.enabled && c.legal.items.length > 0 && (
        <section className="bg-slate-50 py-12">
          <div className="container-mv">
            <h2 className="font-heading text-2xl font-bold text-mv-deep-navy">{c.legal.title}</h2>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {c.legal.items.map((item) => (
                <div key={item.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <dt className="text-xs font-bold uppercase tracking-wide text-mv-slate">{item.label}</dt>
                  <dd className="mt-1 font-semibold text-mv-deep-navy">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* ───── Hỏi đáp ───── */}
      {c.faq.items.length > 0 && (
        <section className="bg-slate-50 py-16 md:py-20">
          <div className="container-mv max-w-3xl">
            <Reveal className="text-center">
              <Eyebrow>{c.faq.eyebrow}</Eyebrow>
              <Title className="mt-4" text={c.faq.title} accentClass="" />
            </Reveal>
            <FaqSideRails path={STUDENT_TOURS_PATH} className="mt-10 flex flex-col gap-3">
              {c.faq.items.map((item, index) => (
                <details key={item.question} open={index === 0} className="group rounded-2xl bg-white px-5 py-4 shadow-soft ring-1 ring-mv-border-soft">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-mv-deep-navy [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-mv-slate">{item.answer}</p>
                </details>
              ))}
            </FaqSideRails>
          </div>
        </section>
      )}

      {/* ───── Trao đổi chương trình ───── */}
      <section id="tu-van" className="relative scroll-mt-28 overflow-hidden bg-mv-deep-navy py-16 md:py-24">
        <DecoSet
          show={c.decor.consult}
          items={[
            { name: 'plane', pos: { left: '5%', top: 40 }, size: 110, rotate: -14, desktopOnly: true },
            { name: 'cap', pos: { right: '6%', top: 30 }, size: 100, rotate: 10, delay: 0.8 },
            { name: 'spark', pos: { right: '9%', bottom: 40 }, size: 46, delay: 0.4, desktopOnly: true },
          ]}
        />
        <div className="container-mv relative z-10">
          <div className="mx-auto max-w-2xl">
            <div className="text-center text-white">
              <Eyebrow className="bg-white/15 text-white">{c.consult.eyebrow}</Eyebrow>
              <h2 className="mt-4 text-balance font-heading text-3xl font-extrabold md:text-4xl">{c.consult.title}</h2>
              <p className="mt-3 text-white/85">{c.consult.description}</p>
            </div>
            <div className="mt-8 rounded-3xl bg-white p-2 shadow-2xl">
              <StudentConsultationForm
                form={c.consult.form}
                programOptions={c.consult.serviceOptions}
                tags={STUDENT_LEAD_TAGS}
              />
            </div>
          </div>
        </div>
      </section>
      {c.letter.enabled && <LetterFloatingButton label={c.letter.floatingLabel} />}
    </SiteChrome>
  )
}

