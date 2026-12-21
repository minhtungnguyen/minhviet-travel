import Link from 'next/link'
import { BookOpenText, Check, Download, Mail } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { Reveal } from '@/components/mv/reveal'
import { PageShare } from '@/components/comments/page-share'
import { contentsWithCount, LETTER_PATH, LETTER_PDF_PATH } from '@/lib/student-tours/letter/model'
import type { StudentToursContent } from '@/lib/student-tours/student-tours-content'

/**
 * Khối "Thư ngỏ gửi Nhà trường" trên trang tour học sinh: phong thư hé mở
 * (ảnh thật trên lá thư, dấu sáp vàng), danh sách nội dung, nút đọc thư,
 * tải PDF và chia sẻ (Zalo…). Chữ và ảnh: CMS `letter`.
 */
export function LetterEnvelope({ letter, className }: { letter: StudentToursContent['letter']; className?: string }) {
  return (
    <div className={className}>
      <div className="group relative mx-auto aspect-[4/3] w-full max-w-md [perspective:1200px]">
        {/* Thân sau phong thư */}
        <div className="absolute inset-x-0 bottom-0 h-[62%] rounded-2xl bg-[#0B1F5C] shadow-[0_24px_50px_rgba(11,31,92,0.35)]" />
        {/* Lá thư nhô lên */}
        <div className="absolute inset-x-[7%] bottom-[22%] h-[76%] rounded-xl bg-white p-3 shadow-lg transition-transform duration-500 ease-out group-hover:-translate-y-4 motion-reduce:transition-none">
          <div className="relative h-[54%] overflow-hidden rounded-lg bg-slate-100">
            {letter.cover.src ? <Image src={letter.cover.src} alt={letter.cover.alt} fill sizes="(min-width: 768px) 400px, 85vw" className="object-cover" /> : null}
          </div>
          <p className="mt-2.5 font-heading text-lg font-extrabold tracking-[0.18em] text-[#0B1F5C]">{letter.pdf.title}</p>
          <p className="line-clamp-1 text-xs font-semibold text-[#B8860B]">{letter.pdf.programName}</p>
          <div className="mt-2 space-y-1.5">
            <div className="h-1.5 w-11/12 rounded bg-slate-200" />
            <div className="h-1.5 w-4/5 rounded bg-slate-200" />
          </div>
        </div>
        {/* Thân trước phong thư (hai vạt chéo) */}
        <div
          className="absolute inset-x-0 bottom-0 h-[38%] rounded-b-2xl bg-[#13307E]"
          style={{ clipPath: 'polygon(0 0, 50% 58%, 100% 0, 100% 100%, 0 100%)' }}
        />
        {/* Dấu sáp */}
        <div className="absolute bottom-[9%] left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full bg-gradient-to-br from-[#F2CF6B] to-[#B8860B] text-[#0B1F5C] shadow-[0_6px_16px_rgba(184,134,11,0.45)] ring-4 ring-[#F2CF6B]/30">
          <Mail className="size-6" />
        </div>
      </div>
    </div>
  )
}

export function LetterBlock({ letter, programCount }: { letter: StudentToursContent['letter']; programCount: number }) {
  if (!letter.enabled) return null
  return (
    <section id="thu-ngo" className="scroll-mt-28 border-t border-slate-200 bg-white py-16 md:py-24">
      <div className="container-mv grid items-center gap-10 md:grid-cols-[1fr_1.05fr] lg:gap-16">
        <Reveal>
          <LetterEnvelope letter={letter} />
        </Reveal>
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-[#8A6508] ring-1 ring-amber-200">
            <Mail className="size-3.5" /> {letter.eyebrow}
          </span>
          <h2 className="mt-4 text-balance font-heading text-3xl font-extrabold text-mv-deep-navy md:text-4xl">{letter.title}</h2>
          <p className="mt-4 text-pretty leading-relaxed text-slate-600">{letter.description}</p>
          {letter.contents.length > 0 && (
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {contentsWithCount(letter.contents, programCount).map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm font-medium text-mv-deep-navy">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-mv-journey-blue/10 text-mv-journey-blue">
                    <Check className="size-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={LETTER_PATH}
              className="inline-flex items-center gap-2 rounded-2xl bg-mv-journey-blue px-6 py-3.5 font-bold text-white shadow-sm transition hover:bg-mv-deep-navy"
            >
              <BookOpenText className="size-4" /> {letter.viewLabel}
            </Link>
            <a
              href={`${LETTER_PDF_PATH}?tai=1`}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 px-5 py-3 font-bold text-mv-deep-navy transition hover:border-mv-journey-blue hover:text-mv-journey-blue"
            >
              <Download className="size-4" /> {letter.downloadLabel}
            </a>
            <PageShare path={LETTER_PATH} title={`${letter.pdf.title} – ${letter.pdf.programName}`} text={letter.description} tone="soft" />
          </div>
        </Reveal>
      </div>
    </section>
  )
}
