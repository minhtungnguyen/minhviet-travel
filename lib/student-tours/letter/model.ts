import { programsByLevel, publishedProgramCount, type StudentTone, type StudentToursContent } from '@/lib/student-tours/student-tours-content'

/**
 * Nội dung thư ngỏ gửi nhà trường (PDF + trang đọc thư), dựng từ CMS trang
 * "Tour học sinh, sinh viên": chữ riêng của thư ở `letter`, còn danh mục,
 * "nhà trường nhận được gì", an toàn 3 lớp và lời cam kết lấy từ các phần
 * khác của trang. Nhờ vậy web và thư luôn nói cùng một điều.
 */

export const LETTER_PATH = '/tour-hoc-sinh-sinh-vien/thu-ngo'
export const LETTER_PDF_PATH = `${LETTER_PATH}/pdf`
export const LETTER_FILE_NAME = 'thu-ngo-minh-viet-travel.pdf'

/** Màu mạch nội dung, khớp giao diện web (program-card TONE_HEX). */
export const LETTER_TONE_HEX: Record<StudentTone, string> = {
  heritage: '#DC2626',
  nature: '#16A34A',
  skills: '#D97706',
  stem: '#0891B2',
  career: '#7C3AED',
}

export type LetterSite = { legalName: string; address: string; hotline: string; email: string; website: string }

export type LetterProgram = {
  title: string
  subtitle: string
  grades: string
  duration: string
  summary: string
  tags: { label: string; color: string }[]
  /** Chỉ ảnh thật (không dùng ảnh minh họa trong thư). */
  thumb?: string
  credit?: string
}

export type LetterLevel = { name: string; badge: string; title: string; description: string; programs: LetterProgram[] }

export type LetterModel = {
  texts: StudentToursContent['letter']['pdf']
  cover?: { src: string; credit?: string }
  levels: LetterLevel[]
  programCount: number
  benefits: { title: string; description: string }[]
  benefitsTitle: string
  safety: { title: string; points: string[] }[]
  safetyTitle: string
  safetyDescription: string
  pledge?: { quote: string; name: string; role: string }
  /** Ảnh đoàn thật cho trang cuối (tối đa 6, từ phần "Ảnh đoàn thực tế"). */
  gallery: string[]
  galleryTitle: string
  site: LetterSite
}

/** Rút gọn đoạn mô tả cho bảng danh mục (cắt ở ranh giới từ). */
export function shortSummary(text: string, max = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[,;:.\s]+$/, '')}…`
}

export function contentsWithCount(items: string[], count: number) {
  return items.map((item) => item.replaceAll('{n}', String(count)))
}

export function buildLetterModel(c: StudentToursContent, site: LetterSite): LetterModel {
  const levels = programsByLevel(c)
    .filter((g) => g.total > 0)
    .map(({ level, featured, more }) => ({
      name: level.name,
      badge: level.badge,
      title: [level.title, level.titleAccent].filter(Boolean).join(' '),
      description: level.description,
      programs: [...featured, ...more].map((p) => ({
        title: p.title,
        subtitle: p.subtitle,
        grades: p.grades,
        duration: p.duration,
        summary: shortSummary(p.summary),
        tags: p.tags.map((t) => ({ label: t.label, color: LETTER_TONE_HEX[t.tone] })),
        thumb: p.coverKind === 'real' && p.cover.src ? p.cover.src : undefined,
        credit: p.coverKind === 'real' && p.cover.src ? p.cover.credit || undefined : undefined,
      })),
    }))
  const { pledge } = c.safety
  return {
    texts: c.letter.pdf,
    cover: c.letter.cover.src ? { src: c.letter.cover.src, credit: c.letter.cover.credit || undefined } : undefined,
    levels,
    programCount: publishedProgramCount(c),
    benefits: c.benefits.items.map(({ title, description }) => ({ title, description })),
    benefitsTitle: [c.benefits.title, c.benefits.titleAccent].filter(Boolean).join(' '),
    safety: c.safety.layers.map(({ title, points }) => ({ title, points })),
    safetyTitle: [c.safety.title, c.safety.titleAccent].filter(Boolean).join(' '),
    safetyDescription: c.safety.description,
    pledge: pledge.enabled && pledge.quote && pledge.name ? { quote: pledge.quote, name: pledge.name, role: pledge.role } : undefined,
    gallery: c.gallery.images.filter((i) => !i.credit).slice(0, 6).map((i) => i.src),
    galleryTitle: c.gallery.title,
    site,
  }
}
