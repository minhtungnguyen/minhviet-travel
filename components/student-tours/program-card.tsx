import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import type { DecoSpec } from '@/components/student-tours/deco-icons'
import { studentProgramPath, type LevelTheme, type StudentProgram, type StudentTone, type StudentToursContent } from '@/lib/student-tours/student-tours-content'
import { cn } from '@/lib/utils'

/** Màu năm mạch nội dung: thẻ, nhãn và bản đồ dùng chung để nhìn là nhận ra. */
export const TONE_HEX: Record<StudentTone, string> = {
  heritage: '#DC2626',
  nature: '#16A34A',
  skills: '#F59E0B',
  stem: '#0891B2',
  career: '#7C3AED',
}

/** Màu nền chặng + bộ biểu tượng góc (owner 21/12: mỗi chặng một màu, không để một màu). */
export const LEVEL_STYLES: Record<
  LevelTheme,
  { bg: string; badge: string; accent: string; dot: string; verb: string; dots: string; decos: DecoSpec[]; fallback: string }
> = {
  sun: {
    bg: 'bg-gradient-to-b from-amber-50 to-amber-100',
    badge: 'bg-amber-500',
    accent: 'text-amber-700',
    dot: 'bg-amber-500',
    verb: 'bg-amber-100 text-amber-800',
    dots: '#FCD34D',
    fallback: 'from-amber-400 to-orange-500',
    decos: [
      { name: 'sun', pos: { right: '4%', top: 30 }, size: 140 },
      { name: 'sprout', pos: { left: '1%', bottom: 20 }, size: 115, rotate: -6, delay: 0.5, desktopOnly: true },
      { name: 'heart', pos: { right: '22%', top: 70 }, size: 46, rotate: 12, delay: 1, desktopOnly: true },
    ],
  },
  leaf: {
    bg: 'bg-gradient-to-b from-emerald-50 to-emerald-100',
    badge: 'bg-emerald-500',
    accent: 'text-emerald-700',
    dot: 'bg-emerald-500',
    verb: 'bg-emerald-100 text-emerald-800',
    dots: '#6EE7B7',
    fallback: 'from-emerald-500 to-teal-600',
    decos: [
      { name: 'pagoda', pos: { right: '4%', top: 28 }, size: 140, rotate: 4 },
      { name: 'leaf', pos: { left: '1%', bottom: 24 }, size: 100, rotate: -20, delay: 0.6, desktopOnly: true },
      { name: 'camera', pos: { right: '24%', top: 66 }, size: 56, rotate: -10, delay: 1.1, desktopOnly: true },
    ],
  },
  sky: {
    bg: 'bg-gradient-to-b from-blue-50 to-blue-100',
    badge: 'bg-blue-600',
    accent: 'text-blue-700',
    dot: 'bg-blue-600',
    verb: 'bg-blue-100 text-blue-800',
    dots: '#93C5FD',
    fallback: 'from-sky-500 via-blue-700 to-[#0B1F5C]',
    decos: [
      { name: 'bulb', pos: { right: '4%', top: 26 }, size: 130, rotate: 8 },
      { name: 'book', pos: { left: '1%', bottom: 22 }, size: 110, rotate: -8, delay: 0.5, desktopOnly: true },
      { name: 'robot', pos: { right: '22%', top: 60 }, size: 64, rotate: -6, delay: 1, desktopOnly: true },
    ],
  },
  violet: {
    bg: 'bg-gradient-to-b from-violet-50 to-violet-100',
    badge: 'bg-violet-600',
    accent: 'text-violet-700',
    dot: 'bg-violet-600',
    verb: 'bg-violet-100 text-violet-800',
    dots: '#C4B5FD',
    fallback: 'from-violet-500 to-indigo-700',
    decos: [
      { name: 'cap', pos: { right: '4%', top: 28 }, size: 140, rotate: -8 },
      { name: 'spark', pos: { right: '24%', top: 70 }, size: 40, delay: 0.7, desktopOnly: true },
    ],
  },
}

const LEVEL_FALLBACK_ICON: Record<string, string> = { heritage: '🏛️', nature: '🌿', skills: '🤝', stem: '🔬', career: '🎯' }

type Labels = Pick<StudentToursContent['levels'], 'realPhotoLabel' | 'illustrationLabel' | 'noPhotoLabel'>

/** Thẻ ảnh lớn của một chương trình mẫu; bấm vào mở trang riêng. */
export function ProgramCard({ program: p, labels, wide }: { program: StudentProgram; labels: Labels; wide?: boolean }) {
  const accent = TONE_HEX[p.tone]
  const badge = p.coverKind === 'real' ? labels.realPhotoLabel : p.coverKind === 'illustration' ? labels.illustrationLabel : labels.noPhotoLabel
  return (
    <Link
      href={studentProgramPath(p.slug)}
      className={cn(
        'group relative block h-64 overflow-hidden rounded-[22px] border-b-[6px] shadow-[0_14px_34px_rgba(2,6,23,0.18)] transition hover:-translate-y-1 hover:shadow-[0_20px_40px_rgba(2,6,23,0.25)] md:h-72',
        wide && 'col-span-2',
      )}
      style={{ borderBottomColor: accent }}
    >
      {p.coverKind !== 'none' && p.cover.src ? (
        <Image
          src={p.cover.src}
          alt={p.cover.alt}
          fill
          sizes={wide ? '(min-width: 1024px) 34vw, 100vw' : '(min-width: 1024px) 17vw, 50vw'}
          className="object-cover transition duration-700 group-hover:scale-[1.06]"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-sky-500 via-blue-700 to-[#0B1F5C] text-6xl" aria-hidden>
          {LEVEL_FALLBACK_ICON[p.tone]}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent from-35% to-[rgba(2,6,23,0.85)]" />
      <span className="absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-xs font-extrabold text-white" style={{ background: accent }}>
        {p.duration}
      </span>
      <span
        className={cn(
          'absolute right-2.5 top-2.5 rounded-full px-2 py-1 text-[10px] font-bold',
          p.coverKind === 'real' ? 'bg-emerald-100 text-emerald-800' : 'bg-white/90 text-slate-600',
        )}
      >
        {p.coverKind === 'real' ? '📷 ' : p.coverKind === 'illustration' ? '🎨 ' : ''}
        {badge}
      </span>
      <div className="absolute inset-x-3.5 bottom-3.5 text-white">
        <h3 className="font-heading text-base font-extrabold leading-tight [text-shadow:0_2px_8px_rgba(0,0,0,0.4)] md:text-[17px]">{p.title}</h3>
        {wide && p.subtitle && <p className="mt-0.5 text-sm text-white/85">{p.subtitle}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {p.tags.map((t) => (
            <span key={t.label} className="rounded-lg px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: TONE_HEX[t.tone] }}>
              {t.label}
            </span>
          ))}
        </div>
      </div>
    </Link>
  )
}

/** Dòng nhỏ cho chương trình không hiện thành thẻ ảnh. */
export function ProgramChip({ program: p }: { program: StudentProgram }) {
  return (
    <Link
      href={studentProgramPath(p.slug)}
      className="group inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-mv-deep-navy shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className="size-2 rounded-full" style={{ background: TONE_HEX[p.tone] }} />
      {p.title}
      <span className="text-xs font-normal text-mv-slate">· {p.duration}</span>
      <ArrowRight className="size-3.5 opacity-60 transition group-hover:translate-x-0.5" />
    </Link>
  )
}
