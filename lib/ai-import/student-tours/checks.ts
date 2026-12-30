import { z } from 'zod'
import { buildCorpus, numbersInText, verifyQuote, type SourceText } from '@/lib/ai-import/group-tours/checks'
import { clip, lines, overlap, quoteCheckOf, readableProblem, scanTexts, strangeNames, strangeNamesMessage, textsOf, timesIn, withoutRepeats, words, type ProgramChecks, type ProgramFlag } from '@/lib/ai-import/custom-tours/checks'
import type { AiStudentExtraction, AiStudentProgram } from '@/lib/ai-import/student-tours/ai-schema'
import { STUDENT_TONES, studentProgramContentSchema, type StudentProgramContent } from '@/lib/student-tours/student-tours-content'

/**
 * Code checks on every school programme draft (pure, unit-tested). Same rules
 * as Tour thiết kế riêng, plus what schools need: no school, class or teacher
 * name, no promise without proof, and the level must fit the grades.
 */

export type ExistingStudentRef = { id: string; slug: string; title: string; route: string; duration: string }
export type StudentRawItem = {
  content: StudentProgramContent
  /** Real school, staff only. */
  clientName: string
  match: ExistingStudentRef | null
}
export type StudentChecks = ProgramChecks<StudentRawItem>

// ---------------------------------------------------------------------------
// The reviewer's version: same shape as a programme, but boxes may still be empty.

const str = z.string().max(5000)
const image = z.object({ src: str, alt: str, credit: str.optional() })
const tone = z.enum(STUDENT_TONES)
export const reviewedStudentProgramsSchema = z.object({
  programs: z
    .array(
      z.object({
        content: z.object({
          level: str,
          title: str,
          subtitle: str,
          grades: str,
          duration: str,
          route: str,
          cover: image,
          coverKind: z.enum(['real', 'illustration', 'none']),
          tone,
          tags: z.array(z.object({ label: str, tone })).max(20),
          summary: str,
          highlights: z.array(str).max(40),
          goals: z.array(str).max(40),
          schedule: z.array(z.object({ time: str, title: str, description: str })).max(120),
          services: z.array(str).max(60),
          gallery: z.array(image).max(8),
          posterUrl: str,
        }),
        clientName: z.string().max(200),
      }),
    )
    .max(20),
})
export type ReviewedStudentPrograms = z.infer<typeof reviewedStudentProgramsSchema>
type Draft = ReviewedStudentPrograms['programs'][number]

// ---------------------------------------------------------------------------
// AI answer → programme

const LEVELS = ['tieu-hoc', 'thcs', 'thpt', 'dai-hoc']
const GRADES: Record<string, [from: number, to: number]> = { 'tieu-hoc': [1, 5], thcs: [6, 9], thpt: [10, 12] }
const toTone = (value: string) => STUDENT_TONES.find((t) => t === value) ?? 'heritage'
/** "6h30-8h00" → "06:30 – 08:00", the way student programmes on the web write time. */
export const studentTime = (time: string | null | undefined) =>
  clip((time ?? '').replace(/(\d{1,2})\s*[:hg]\s*(\d{2})?(?!\d)/gi, (_, h: string, m?: string) => `${h.padStart(2, '0')}:${m ?? '00'}`).replace(/\s*[-–—]\s*(?=\d)/g, ' – '), 30)

export function toStudentDraft(ai: AiStudentProgram): Draft {
  const half = ai.days > 0 && ai.days < 1
  const days = Math.min(30, Math.max(1, Math.round(ai.days) || 1))
  const nights = ai.nights ?? days - 1
  const title = clip(ai.title, 120)
  return {
    content: {
      level: LEVELS.includes(ai.level) ? ai.level : '',
      title,
      subtitle: clip(ai.subtitle, 120),
      grades: clip(ai.grades, 60),
      duration: half ? 'Nửa ngày' : days === 1 && nights === 0 ? '1 ngày' : `${days} ngày ${nights} đêm`,
      route: clip(ai.route, 160),
      cover: { src: '', alt: title || 'Ảnh chương trình' },
      coverKind: 'none',
      tone: toTone(ai.tone),
      tags: ai.tags.map((t) => ({ label: clip(t.label, 30), tone: toTone(t.tone) })).filter((t) => t.label).slice(0, 4),
      summary: clip(ai.summary, 600),
      highlights: lines(ai.highlights, 160, 8),
      goals: lines(ai.goals, 200, 8),
      // Never cut here: more than 24 rows is a red flag, so no activity disappears unseen.
      schedule: ai.schedule
        .map((s) => ({ time: [days > 1 ? `N${s.day}` : '', studentTime(s.time)].filter(Boolean).join(' · '), title: clip(s.title, 120), description: clip(s.description, 400) }))
        .filter((s) => s.title)
        .slice(0, 120),
      services: lines(ai.services, 120, 12),
      gallery: [],
      posterUrl: '',
    },
    clientName: clip([ai.schoolName, ai.travelDates].filter(Boolean).join(', '), 200),
  }
}

export const reviewedStudentsOf = (extraction: AiStudentExtraction): ReviewedStudentPrograms => ({ programs: extraction.programs.map(toStudentDraft) })

// ---------------------------------------------------------------------------
// Leaks

const FIELD_NAMES: Record<string, string> = {
  level: 'Cấp học', title: 'Tên chương trình', subtitle: 'Dòng phụ', grades: 'Lớp phù hợp', duration: 'Thời lượng', route: 'Tuyến điểm', cover: 'Ảnh bìa',
  tone: 'Mạch nội dung', tags: 'Nhãn', summary: 'Đoạn giới thiệu', highlights: 'Điểm nhấn', goals: 'Mục tiêu bài học', schedule: 'Lịch trình', services: 'Dịch vụ',
}
/** "schedule.3.title" → "Lịch trình, dòng 4". */
export function studentFieldName(path: string): string {
  const [root, i] = path.split('.')
  const name = FIELD_NAMES[root] ?? root
  return i !== undefined && /^\d+$/.test(i) ? `${name}, dòng ${Number(i) + 1}` : name
}
const textsOfStudent = (content: Draft['content']) => textsOf(content, ['level', 'cover', 'coverKind', 'tone', 'gallery', 'posterUrl'], studentFieldName)

/** A capital, then the rest of the name. */
const NAME = String.raw`\p{Lu}[\p{L}\d]+`
/** "Trường THCS Lê Lợi", "Tiểu học Hoa Sen". */
const SCHOOL = new RegExp(String.raw`(?<!\p{L})(?:(?:[Tt]rường|TRƯỜNG)\s+)?(?:THCS|THPT|TH|PTTH|[Tt]iểu [Hh]ọc|[Mm]ầm [Nn]on|[Tt]rung [Hh]ọc(?: [Cc]ơ [Ss]ở| [Pp]hổ [Tt]hông)?)\s+(?:&\s+)?(?!THCS|THPT|[Tt]rue|TRUE)${NAME}(?:\s+${NAME})*`, 'u')
const HOST = new RegExp(String.raw`(?<!\p{L})(?:[Đđ]ại [Hh]ọc|ĐH|[Cc]ao [Đđ]ẳng|CĐ|[Hh]ọc [Vv]iện)\s+${NAME}(?:\s+${NAME})*`, 'u')
/** "6A6", "10A1", "lớp 3A"; not "2N1Đ", "3D". */
const CLASS = /(?<![\p{L}\d])(?:1[0-2]|[1-9])[A-CE-GI-M]\d{1,2}(?![\p{L}\d])|[Ll]ớp\s+(?:1[0-2]|[1-9])\s?[A-M]\d{0,2}(?![\p{L}\d])/u
const TEACHER = new RegExp(String.raw`(?<!\p{L})(?:[Tt]hầy(?: giáo)?|[Cc]ô giáo|GVCN|[Gg]iáo viên(?: chủ nhiệm)?|[Hh]iệu [Tt]rưởng|[Hh]iệu [Pp]hó)(?:\s+(?:thầy|cô|ông|bà))?\s*:?\s+(?!Cô(?!\p{L})|Hiệu|Chủ)${NAME}`, 'u')
/** "cô Lan"; Cô Tô and Cô Tiên are places. */
const MISS = /(?<!\p{L})cô\s+(?!Tô(?!\p{L})|Tiên(?!\p{L}))\p{Lu}\p{L}+/u
const PROMISE = /tuyệt đối|100\s?%|cam kết|đảm bảo an toàn|bảo đảm an toàn/iu

export function scanStudentText(content: Draft['content'], ai: AiStudentProgram | null, hiddenNames: string[], index: number): ProgramFlag[] {
  const texts = textsOfStudent(content)
  const names = { clients: [...(ai?.schoolName ? [ai.schoolName] : []), ...(ai?.schoolMentions ?? []), ...hiddenNames], partners: ai?.partnerNames ?? [], flights: [] }
  const flags = scanTexts(texts, names, index, 'Trang học sinh không ghi giá, web ghi "Báo giá theo đoàn".')
  for (const { path, field, text } of texts) {
    const add = (level: 'red' | 'yellow', message: string) => flags.push({ level, kind: level === 'red' ? 'leak' : 'check', tour: index, field, path, message })
    const found = (pattern: RegExp) => pattern.exec(text)?.[0].trim()
    const school = found(SCHOOL)
    // The name read from the file may already have been reported for this box.
    if (school && !flags.some((f) => f.path === path && f.message.includes(school))) add('red', `Có tên trường "${school}"`)
    const host = found(HOST)
    if (host) add('yellow', `Có tên "${host}": chỉ giữ khi đây là nơi đến đã nhận đón đoàn, không phải trường của khách`)
    const klass = found(CLASS)
    if (klass) add('red', `Có tên lớp "${klass}"`)
    const teacher = found(TEACHER)
    if (teacher) add('red', `Có tên giáo viên "${teacher}"`)
    else if (found(MISS)) add('yellow', `Có chữ "${found(MISS)}": nếu là tên giáo viên thì bỏ`)
    for (const person of ai?.teacherNames ?? []) if (person.trim().length >= 5 && text.includes(person.trim())) add('red', `Có tên người "${person.trim()}"`)
    const promise = found(PROMISE)
    if (promise) add('red', `Có chữ "${promise}": câu chưa có căn cứ, viết lại cho cụ thể`)
  }
  return flags
}

// ---------------------------------------------------------------------------
// Draft against the file

const daysOf = (duration: string) => Number(/(\d+)\s*(?:ngày|n)/iu.exec(duration)?.[1] ?? 1)

function findSimilar(content: Draft['content'], existing: ExistingStudentRef[]): ExistingStudentRef | null {
  const scored = existing
    .filter((p) => daysOf(p.duration) === daysOf(content.duration))
    .map((p) => {
      const title = overlap(words(content.title), words(p.title))
      return { p, score: p.route && content.route ? overlap(words(content.route), words(p.route)) * 0.6 + title * 0.4 : title }
    })
    .sort((a, b) => b.score - a.score)
  return scored[0] && scored[0].score >= 0.75 ? scored[0].p : null
}

function checkOne(index: number, { content }: Draft, ai: AiStudentProgram | null, sources: SourceText[], match: ExistingStudentRef | null, hiddenNames: string[]): ProgramFlag[] {
  const parsed = studentProgramContentSchema.safeParse(content)
  const flags: ProgramFlag[] = (parsed.success ? [] : parsed.error.issues).map((issue) => {
    const path = issue.path.join('.')
    const message = path === 'level' ? 'Chọn cấp học.' : path === 'tags' && issue.code === 'too_small' ? 'Cần ít nhất một nhãn.' : path === 'schedule' ? 'Nhiều hơn 24 dòng: gộp bớt các việc nhỏ liền nhau.' : issue.code === 'custom' ? issue.message : readableProblem(issue.code ?? '', path)
    return { level: 'red', kind: 'missing', tour: index, field: studentFieldName(path), path, message }
  })
  flags.push(...scanStudentText(content, ai, hiddenNames, index))
  const look = (path: string, message: string) => flags.push({ level: 'yellow', kind: 'check', tour: index, field: studentFieldName(path), path, message })
  const info = (path: string, message: string) => flags.push({ level: 'info', tour: index, field: studentFieldName(path), path, message })
  const corpus = buildCorpus(sources)
  const sourceText = sources.map((s) => s.text).join('\n')

  const range = GRADES[content.level]
  const grades = (content.grades.match(/\d+/g) ?? []).map(Number)
  if (range && grades.length && !grades.some((g) => g >= range[0] && g <= range[1])) look('grades', `"${content.grades}" không thuộc cấp học đang chọn.`)
  const scheduleDays = new Set(content.schedule.map((s) => /^N(\d+)/.exec(s.time)?.[1] ?? '1')).size
  if (content.schedule.length && scheduleDays !== daysOf(content.duration)) look('duration', `Ghi "${content.duration}" nhưng lịch trình có ${scheduleDays} ngày.`)
  if (!content.schedule.length) look('schedule', 'Chưa có lịch trình: xem file có ghi giờ không.')

  if (ai) {
    const quoted = (quote: string | null, path: string, message: string) => {
      if (['not_found', 'missing'].includes(verifyQuote(quote, corpus))) look(path, message)
    }
    quoted(ai.durationQuote, 'duration', 'Không tìm thấy trong file câu ghi thời lượng: xem lại.')
    quoted(ai.gradesQuote, 'grades', 'Không tìm thấy trong file câu ghi khối lớp: xem lại cấp học và lớp.')
    if (ai.goals.length) quoted(ai.goalsQuote, 'goals', 'Không tìm thấy mục tiêu trong file: xem AI có tự viết thêm không.')
    else info('goals', 'File không ghi mục tiêu bài học. Có thể điền tay, trường thường xem phần này.')
    ai.uncertainties.slice(0, 12).forEach((note) => flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'AI chưa chắc', message: clip(note, 300) }))
    if (ai.priceTablesFound) flags.push({ level: 'info', tour: index, field: 'Giá', message: 'File có giá. AI không chép; trang học sinh ghi "Báo giá theo đoàn".' })
  }

  if (corpus.hasText) {
    const inFile = timesIn(sourceText)
    content.schedule.forEach((step, i) => {
      if ([...timesIn(step.time)].some((t) => !inFile.has(t))) look(`schedule.${i}.time`, `Giờ "${step.time}" không có trong file.`)
    })
    const known = new Set(numbersInText(sourceText).map(Number))
    if (grades.length && !grades.some((g) => known.has(g))) look('grades', `Số lớp trong "${content.grades}" không có trong file.`)
    const strange = strangeNames(textsOfStudent(content).filter((t) => /^(route|schedule|highlights|goals|services)/.test(t.path)), corpus.folded)
    if (strange.length) look('schedule', strangeNamesMessage(strange))
  } else {
    flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'File gốc', message: 'File là ảnh nên máy không tự đối chiếu được: so bằng mắt với file gốc (giờ, điểm đến, lớp).' })
  }
  if (match) look('title', `Giống chương trình đang có "${match.title}". Nếu trùng thì từ chối bản này.`)
  return flags
}

/** `reviewed` = the version the reviewer edited; without it the AI's own draft is checked. */
export function checkStudentPrograms(extraction: AiStudentExtraction, reviewed: ReviewedStudentPrograms | null, sources: SourceText[], existing: ExistingStudentRef[], options: { hiddenNames: string[] }): Omit<StudentChecks, 'checkedAt'> {
  const flags: ProgramFlag[] = []
  if (extraction.fileNote?.trim()) flags.push({ level: 'info', tour: null, field: 'Về file', message: clip(extraction.fileNote, 400) })
  const rawItems = (reviewed ?? reviewedStudentsOf(extraction)).programs.map((draft, index) => {
    const match = findSimilar(draft.content, existing)
    flags.push(...checkOne(index, draft, extraction.programs[index] ?? null, sources, match, options.hiddenNames))
    return { content: draft.content as StudentProgramContent, clientName: draft.clientName, match }
  })
  return { flags: withoutRepeats(flags), rawItems, quoteCheck: quoteCheckOf(sources) }
}
