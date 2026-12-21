import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ChevronRight, Download, ExternalLink, FileText } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageShare } from '@/components/comments/page-share'
import { LetterEnvelope } from '@/components/student-tours/letter-block'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { LETTER_PATH, LETTER_PDF_PATH, LETTER_TONE_HEX } from '@/lib/student-tours/letter/model'
import { programsByLevel, publishedProgramCount, STUDENT_TOURS_PATH, studentProgramPath } from '@/lib/student-tours/student-tours-content'

/**
 * Trang đọc thư ngỏ /tour-hoc-sinh-sinh-vien/thu-ngo: thầy cô mở link từ
 * Zalo là đọc được ngay trên điện thoại (bản HTML), có danh mục bấm vào từng
 * chương trình, nút tải PDF; máy tính xem thêm bản PDF nhúng trong trang.
 */
export async function StudentLetterPage() {
  const c = await getCmsPageContent('tour-hoc-sinh-sinh-vien')
  const L = c.letter
  if (!L.enabled) notFound()
  const t = L.pdf
  const groups = programsByLevel(c).filter((g) => g.total > 0)
  const count = publishedProgramCount(c)

  return (
    <SiteChrome>
      {/* Đầu trang */}
      <section className="relative overflow-hidden bg-[#0B1F5C] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(47,91,216,0.55),transparent_60%)]" aria-hidden />
        <div className="container-mv relative z-10 grid items-center gap-10 pb-14 pt-32 md:grid-cols-[1.1fr_1fr] lg:pb-20 lg:pt-44">
          <div>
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
                <li aria-current="page" className="text-white">
                  {L.eyebrow}
                </li>
              </ol>
            </nav>
            <p className="font-heading text-sm font-extrabold uppercase tracking-[0.3em] text-mv-gold">{t.title}</p>
            <h1 className="mt-3 text-balance font-heading text-3xl font-extrabold leading-tight md:text-5xl">{t.programName}</h1>
            <p className="mt-4 max-w-xl text-white/85">{t.subject}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={`${LETTER_PDF_PATH}?tai=1`}
                className="inline-flex items-center gap-2 rounded-2xl bg-mv-gold px-6 py-3.5 font-bold text-mv-deep-navy shadow-lg transition hover:brightness-105"
              >
                <Download className="size-4" /> {L.downloadLabel}
              </a>
              <a
                href={LETTER_PDF_PATH}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-white/50 px-5 py-3 font-bold text-white transition hover:bg-white/10"
              >
                <FileText className="size-4" /> Mở bản PDF
              </a>
              <PageShare path={LETTER_PATH} title={`${t.title} – ${t.programName}`} text={L.description} />
            </div>
          </div>
          <LetterEnvelope letter={L} className="hidden md:block" />
        </div>
      </section>

      {/* Lá thư */}
      <section className="bg-slate-50 py-12 md:py-20">
        <div className="container-mv">
          <article className="mx-auto max-w-3xl rounded-3xl border-t-4 border-[#D4A93C] bg-white px-6 py-10 shadow-[0_20px_50px_rgba(15,23,42,0.08)] md:px-14 md:py-14">
            <p className="text-center font-heading text-2xl font-extrabold tracking-[0.2em] text-mv-deep-navy">{t.title}</p>
            <p className="mt-2 text-center text-sm text-slate-500">{t.subject}</p>
            <div className="mx-auto mt-4 h-0.5 w-16 bg-[#D4A93C]" />
            <p className="mt-8 font-semibold text-mv-deep-navy">{t.recipient}</p>
            <div className="mt-4 space-y-4 text-pretty leading-relaxed text-slate-700">
              {t.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="mt-10 flex justify-end">
              <div className="text-center">
                <p className="text-slate-500">{t.closing}</p>
                <p className="mt-6 font-heading text-lg font-extrabold text-mv-deep-navy">{t.signerName}</p>
                <p className="text-sm text-slate-500">{t.signerRole}</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Danh mục: bấm vào từng chương trình */}
      <section className="bg-white py-14 md:py-20">
        <div className="container-mv max-w-5xl">
          <h2 className="text-balance font-heading text-2xl font-extrabold text-mv-deep-navy md:text-3xl">{t.catalogueTitle}</h2>
          {t.catalogueNote && <p className="mt-3 max-w-3xl text-slate-600">{t.catalogueNote}</p>}
          <p className="mt-2 text-sm font-semibold text-mv-journey-blue">{count} chương trình · bấm vào để xem lịch trình chi tiết</p>
          <div className="mt-8 space-y-10">
            {groups.map(({ level, featured, more }) => (
              <div key={level.id}>
                <p className="text-xs font-bold uppercase tracking-wide text-[#8A6508]">{level.badge}</p>
                <h3 className="mt-1 font-heading text-xl font-extrabold text-mv-deep-navy">
                  {[level.title, level.titleAccent].filter(Boolean).join(' ')}
                </h3>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[...featured, ...more].map((p) => (
                    <li key={p.slug}>
                      <Link
                        href={studentProgramPath(p.slug)}
                        className="group flex h-full gap-3.5 rounded-2xl border border-slate-200 p-3 transition hover:border-mv-journey-blue hover:shadow-md"
                      >
                        <span className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                          {p.coverKind === 'real' && p.cover.src ? (
                            <Image src={p.cover.src} alt={p.cover.alt} fill sizes="80px" className="object-cover" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-heading font-bold leading-snug text-mv-deep-navy group-hover:text-mv-journey-blue">{p.title}</span>
                            <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{p.duration}</span>
                          </span>
                          <span className="mt-0.5 block text-xs font-semibold text-[#8A6508]">{p.grades}</span>
                          <span className="mt-2 flex flex-wrap gap-1.5">
                            {p.tags.map((tag) => (
                              <span key={tag.label} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                <span className="size-2 rounded-full" style={{ background: LETTER_TONE_HEX[tag.tone] }} />
                                {tag.label}
                              </span>
                            ))}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bản PDF nhúng (máy tính) */}
      <section className="hidden border-t border-slate-200 bg-slate-50 py-14 lg:block">
        <div className="container-mv max-w-5xl">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-2xl font-extrabold text-mv-deep-navy">Bản PDF để in và gửi</h2>
            <a href={LETTER_PDF_PATH} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-bold text-mv-journey-blue hover:underline">
              Mở toàn màn hình <ExternalLink className="size-4" />
            </a>
          </div>
          <iframe src={`${LETTER_PDF_PATH}#view=FitH`} title={`${t.title} – ${t.programName}`} loading="lazy" className="mt-5 h-[80vh] w-full rounded-2xl border border-slate-200 bg-white" />
        </div>
      </section>

      <section className="bg-mv-deep-navy py-12 text-white">
        <div className="container-mv flex flex-col items-center justify-between gap-5 text-center md:flex-row md:text-left">
          <div>
            <p className="font-heading text-2xl font-extrabold">{t.contactTitle}</p>
            <p className="mt-1 text-white/80">{c.consult.description}</p>
          </div>
          <Link href={`${STUDENT_TOURS_PATH}#tu-van`} className="inline-flex items-center gap-2 rounded-2xl bg-mv-gold px-6 py-3.5 font-bold text-mv-deep-navy">
            {c.consult.form.submitLabel} <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </SiteChrome>
  )
}
