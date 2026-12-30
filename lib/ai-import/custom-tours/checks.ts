import { z } from 'zod'
import { BLOCKED_WORDS, EMAIL, LINK, OWN_CONTACTS, PHONE, buildCorpus, numbersInText, verifyQuote, type ImportFlag, type SourceText } from '@/lib/ai-import/group-tours/checks'
import type { AiProgram, AiProgramExtraction } from '@/lib/ai-import/custom-tours/ai-schema'
import { digitsOnly, foldAccents } from '@/lib/ai-import/text'
import { MONEY } from '@/lib/showroom/hotel-spec'
import { SAMPLE_PROGRAM_AUDIENCES, SAMPLE_PROGRAM_REGIONS, programContentSchema, type ProgramContent } from '@/lib/custom-tour/sample-programs-content'

/**
 * Code checks on every programme draft (pure, unit-tested).
 *
 * The files are real trips of real customers, so the first job here is
 * privacy: no customer, partner hotel / restaurant, travel date, flight number
 * or price in the public text ("Lộ", must be fixed). Then honesty: days, times,
 * number of guests and place names are looked up in the file ("Cần xem").
 * `path` points at the box of the form, so a flag is shown next to its box.
 */

export type ProgramFlag = ImportFlag & { path?: string }
export type ExistingProgramRef = { id: string; slug: string; title: string; route: string; days: number }

export type ProgramRawItem = {
  content: ProgramContent
  /** Real customer, staff only. */
  clientName: string
  /** A programme already in Admin that looks the same. */
  match: ExistingProgramRef | null
}

export type ProgramChecks<Item = ProgramRawItem> = {
  flags: ProgramFlag[]
  rawItems: Item[]
  quoteCheck: 'text' | 'partial' | 'none'
  checkedAt: string
}

// ---------------------------------------------------------------------------
// The reviewer's version: same shape as a programme, but boxes may still be empty.

const str = z.string().max(5000)
const image = z.object({ src: str, alt: str })
export const draftProgramSchema = z.object({
  content: z.object({
    title: str,
    subtitle: str,
    route: str,
    duration: str,
    days: z.number(),
    region: z.enum(SAMPLE_PROGRAM_REGIONS),
    audiences: z.array(z.enum(SAMPLE_PROGRAM_AUDIENCES)).max(4),
    themes: z.array(str).max(30),
    departFrom: str,
    transport: str,
    stay: str,
    groupSize: str,
    summary: str,
    image,
    gallery: z.array(image).max(12),
    highlights: z.array(z.object({ title: str, text: str })).max(30),
    itinerary: z
      .array(z.object({ title: str, meals: str, steps: z.array(z.object({ time: str, text: str, choices: z.array(z.object({ title: str, text: str })).max(10).optional() })).max(60) }))
      .max(31),
    options: z.array(z.object({ title: str, items: z.array(str).max(40) })).max(10),
    includes: z.array(str).max(60),
    excludes: z.array(str).max(60),
    notes: z.array(str).max(60),
    referencePrice: z.number().nullable().optional(),
    referencePriceNote: str.optional(),
  }),
  clientName: z.string().max(200),
})
export const reviewedProgramsSchema = z.object({ programs: z.array(draftProgramSchema).max(20) })
export type DraftProgram = z.infer<typeof draftProgramSchema>
export type ReviewedPrograms = z.infer<typeof reviewedProgramsSchema>

// ---------------------------------------------------------------------------
// AI answer → programme (lists mapped, sizes clipped; never fails)

/** Cuts at the last sentence or word that fits, never in the middle of a word. */
export function clip(value: string | null | undefined, max: number): string {
  const text = (value ?? '').normalize('NFC').replace(/[ \t\u00a0]+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; ')) + 1
  return cut.slice(0, sentence > max * 0.6 ? sentence : Math.max(text.lastIndexOf(' ', max), 1)).trim()
}
export const lines = (list: string[], max: number, count: number) => list.map((x) => clip(x, max)).filter(Boolean).slice(0, count)
/** "18:30-20:15" → "18h30 – 20h15", the way every programme on the web writes time. */
export const webTime = (time: string | null | undefined) =>
  clip((time ?? '').replace(/(\d{1,2})\s*[:hg]\s*(\d{2})/gi, (_, h: string, m: string) => `${h.padStart(2, '0')}h${m}`).replace(/\s*[-–—]\s*(?=\d)/g, ' – '), 40)

const pick = <T extends string>(list: readonly T[], value: string): T | undefined => list.find((x) => foldAccents(x) === foldAccents(value))

export function toDraftProgram(ai: AiProgram): DraftProgram {
  const days = Math.min(30, Math.max(1, Math.round(ai.days) || ai.itinerary.length || 1))
  const nights = ai.nights ?? days - 1
  const title = clip(ai.title, 120)
  return {
    content: {
      title,
      subtitle: clip(ai.subtitle, 200),
      route: clip(ai.route, 200),
      duration: days === 1 && nights === 0 ? '1 ngày' : `${days} ngày ${nights} đêm`,
      days,
      region: pick(SAMPLE_PROGRAM_REGIONS, ai.region) ?? 'Liên tuyến',
      audiences: [...new Set(ai.audiences.flatMap((a) => pick(SAMPLE_PROGRAM_AUDIENCES, a) ?? []))],
      themes: lines(ai.themes, 30, 6),
      departFrom: clip(ai.departFrom, 120),
      transport: clip(ai.transport, 200),
      stay: clip(ai.stay, 200),
      groupSize: clip(ai.groupSize, 120),
      summary: clip(ai.summary, 700),
      image: { src: '', alt: title || 'Ảnh chương trình' },
      gallery: [],
      highlights: ai.highlights.map((h) => ({ title: clip(h.title, 100), text: clip(h.text, 400) })).filter((h) => h.title && h.text).slice(0, 6),
      itinerary: ai.itinerary.slice(0, 15).map((day) => ({
        title: clip(day.title, 160),
        meals: clip(day.meals, 60),
        steps: day.steps
          .map((step) => {
            const choices = step.choices.map((c) => ({ title: clip(c.title, 120), text: clip(c.text, 600) })).filter((c) => c.title).slice(0, 4)
            return { time: webTime(step.time), text: clip(step.text, 600) || (choices.length > 1 ? 'Đoàn chọn một trong các lựa chọn:' : ''), ...(choices.length > 1 ? { choices } : {}) }
          })
          .filter((step) => step.text)
          .slice(0, 20),
      })),
      options: ai.options.map((o) => ({ title: clip(o.title, 120), items: lines(o.items, 300, 10) })).filter((o) => o.title && o.items.length).slice(0, 4),
      includes: lines(ai.includes, 300, 15),
      excludes: lines(ai.excludes, 300, 12),
      notes: lines(ai.notes, 400, 10),
    },
    clientName: clip([ai.clientName, ai.travelDates].filter(Boolean).join(', '), 200),
  }
}

export const reviewedOf = (extraction: AiProgramExtraction): ReviewedPrograms => ({ programs: extraction.programs.map(toDraftProgram) })

// ---------------------------------------------------------------------------
// Public text with the box it sits in

export type PublicText = { path: string; field: string; text: string }

const FIELD_NAMES: Record<string, string> = {
  title: 'Tên chương trình',
  subtitle: 'Dòng phụ',
  route: 'Tuyến điểm',
  duration: 'Thời lượng',
  days: 'Số ngày',
  region: 'Vùng',
  audiences: 'Nhóm khách',
  themes: 'Nhãn chủ đề',
  departFrom: 'Khởi hành từ',
  transport: 'Phương tiện',
  stay: 'Lưu trú',
  groupSize: 'Quy mô đoàn',
  summary: 'Đoạn giới thiệu',
  image: 'Ảnh bìa',
  highlights: 'Điểm nhấn',
  itinerary: 'Lịch trình',
  options: 'Phương án cả chương trình',
  includes: 'Bao gồm',
  excludes: 'Không bao gồm',
  notes: 'Ghi chú',
}

/** "itinerary.0.steps.3.choices.1.text" → "Ngày 1, dòng 4, lựa chọn 2". */
export function fieldName(path: string): string {
  const [root, i, part, j, sub, k] = path.split('.')
  if (root !== 'itinerary') return `${FIELD_NAMES[root] ?? root}${i !== undefined && /^\d+$/.test(i) ? ` ${Number(i) + 1}` : ''}`
  if (i === undefined) return 'Lịch trình'
  const step = part === 'steps' && j !== undefined ? `, dòng ${Number(j) + 1}` : ''
  return `Ngày ${Number(i) + 1}${step}${sub === 'choices' && k !== undefined ? `, lựa chọn ${Number(k) + 1}` : ''}`
}

/** Every text inside `content` except `skip`, with the name of its box. */
export function textsOf(content: object, skip: string[], nameOf: (path: string) => string): PublicText[] {
  const out: PublicText[] = []
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') {
      if (value.trim()) out.push({ path, field: nameOf(path), text: value })
    } else if (Array.isArray(value)) value.forEach((entry, i) => walk(entry, `${path}.${i}`))
    else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) walk(entry, `${path}.${key}`)
  }
  for (const [key, value] of Object.entries(content)) if (!skip.includes(key)) walk(value, key)
  return out
}
export const publicTexts = (content: DraftProgram['content']) => textsOf(content, ['image', 'gallery', 'region', 'audiences', 'referencePrice', 'referencePriceNote'], fieldName)

// ---------------------------------------------------------------------------
// Leaks

/** "200k/suất", "2.550.000" without a unit; the patterns of the hotel card catch the rest. */
const PLAIN_MONEY = [/\d{2,4}\s?k(?=\s*(?:\/|$|[,.;)]))/iu, /\d{1,3}(?:[.,]\d{3}){2,}/u]
/** "2N1Đ" is a length, not one đồng. */
const NIGHTS = /\d{1,2}\s?N\s?\d{1,2}\s?Đ(?!\p{L})/giu
const MONEY_FALSE = /triệu\s+(năm|lượt|khách|người)/iu
const FLIGHT = /(?<![\p{L}\d])(?:VJ|VN|QH|BL|VU|9G)\s?-?\d{2,4}(?![\p{L}\d])/gu
const FULL_DATE = /(?<![\d/.])(?:0?[1-9]|[12]\d|3[01])\s?[/.-]\s?(?:0?[1-9]|1[0-2])\s?[/.-]\s?(20\d{2}|\d{2})(?![\d/])/gu
const DAY_MONTH = /(?<![\d/.,])(0?[1-9]|[12]\d|3[01])\s?\/\s?(0?[1-9]|1[0-2])(?![\d/])/gu
/** 24/7, Quốc khánh, Giải phóng, Tết Dương lịch... are not travel dates. */
const COMMON_DAYS = new Set(['24/7', '2/4', '30/4', '1/5', '2/9', '1/1', '8/3', '1/6', '20/11', '1/2', '20/10', '22/12'])
const GENERIC = /\b(cong ty|tnhh|co phan|cp|mtv|chi nhanh|van phong|tap doan|doan|nhom|gia dinh|quy khach|khach|truong|thcs|thpt|tieu hoc|trung hoc|co so|pho thong|mam non|dai hoc|cao dang|hoc vien|hoc sinh|sinh vien|giao vien|nhan vien|can bo|cac|anh|chi|ong|ba|co quan|doanh nghiep|hoi)\b/g
const STAY_WORDS = /\b(khach san|hotel|resort|retreat|homestay|villa|lodge|nha hang|restaurant|quan an|quan|spa|co so|cua hang|tram dung)\b/g
export const squeeze = (text: string) => text.replace(/[^\p{L}\d]+/gu, ' ').trim()

/** The name itself, and its telling part ("Công ty TNHH Juraron Việt Nam" → "juraron"). */
function nameForms(name: string, drop: RegExp): { full: string; core: string } {
  const full = squeeze(foldAccents(name))
  const core = squeeze(full.replace(drop, ' ').replace(/\b(viet nam|vietnam|vn)\b/g, ' '))
  return { full, core: core.length >= 4 ? core : '' }
}
export const contains = (haystack: string, needle: string) => needle !== '' && ` ${haystack} `.includes(` ${needle} `)

export type PrivateNames = { clients: string[]; partners: string[]; flights: string[] }

export function privateNames(ai: AiProgram | null, hiddenNames: string[]): PrivateNames {
  return { clients: [...(ai?.clientName ? [ai.clientName] : []), ...(ai?.clientMentions ?? []), ...hiddenNames], partners: ai?.partnerNames ?? [], flights: ai?.flightNumbers ?? [] }
}

export const scanPublicText = (content: DraftProgram['content'], names: PrivateNames, index: number | null = 0) => scanTexts(publicTexts(content), names, index, 'Giá chỉ điền ở ô Giá tham khảo.')

export function scanTexts(texts: PublicText[], names: PrivateNames, index: number | null, moneyHint: string): ProgramFlag[] {
  const flags: ProgramFlag[] = []
  const clients = names.clients.map((n) => ({ name: n.trim(), ...nameForms(n, GENERIC) })).filter((n) => n.core)
  const partners = names.partners.map((n) => ({ name: n.trim(), ...nameForms(n, STAY_WORDS) })).filter((n) => n.full.length >= 4)
  for (const { path, field, text } of texts) {
    const leak = (message: string) => flags.push({ level: 'red', kind: 'leak', tour: index, field, path, message })
    const look = (message: string) => flags.push({ level: 'yellow', kind: 'check', tour: index, field, path, message })
    const money = [...MONEY, ...PLAIN_MONEY].map((re) => re.exec(text.replace(NIGHTS, ' '))?.[0]).find(Boolean)
    if (money && !MONEY_FALSE.test(text)) leak(`Có số tiền "${money.trim()}". ${moneyHint}`)
    for (const phone of text.match(PHONE) ?? []) if (!OWN_CONTACTS.includes(digitsOnly(phone))) leak(`Có số điện thoại "${phone.trim()}"`)
    for (const email of text.match(EMAIL) ?? []) leak(`Có email "${email}"`)
    for (const url of text.match(LINK) ?? []) if (!OWN_CONTACTS.some((own) => url.toLowerCase().includes(own))) leak(`Có đường dẫn "${url}"`)
    const flights = new Set([...(text.match(FLIGHT) ?? []), ...names.flights.filter((f) => f.trim().length >= 4 && text.includes(f.trim()))])
    for (const flight of flights) leak(`Có số hiệu chuyến bay "${flight}"`)
    for (const m of text.matchAll(FULL_DATE)) {
      if (Number(m[1]) >= 2015 || (m[1].length === 2 && Number(m[1]) >= 20 && Number(m[1]) <= 40)) leak(`Có ngày đi cụ thể "${m[0]}"`)
    }
    for (const m of text.matchAll(DAY_MONTH)) {
      if (!COMMON_DAYS.has(`${Number(m[1])}/${Number(m[2])}`)) look(`Có ngày "${m[0]}": nếu là ngày đi của đoàn thì bỏ`)
    }
    const folded = squeeze(foldAccents(text))
    const seen = new Set<string>()
    for (const n of clients) {
      if (!seen.has(n.core) && contains(folded, n.core)) {
        seen.add(n.core)
        leak(`Có tên cần ẩn "${n.name}"`)
      }
    }
    for (const n of partners) {
      if (contains(folded, n.full)) leak(`Có tên khách sạn / nhà hàng / đối tác "${n.name}"`)
      else if (contains(folded, n.core) && n.core.includes(' ')) look(`Có chữ giống tên đối tác "${n.name}": nếu là tên đối tác thì bỏ`)
    }
    for (const rule of BLOCKED_WORDS) {
      if (!new RegExp(`(^|[^\\p{L}\\d])${foldAccents(rule.word)}([^\\p{L}\\d]|$)`, 'u').test(foldAccents(text))) continue
      // "hoa hồng" here is far more often a rose garden than a commission.
      if (rule.level === 'red' && rule.word !== 'hoa hồng') leak(`Có chữ "${rule.word}": ${rule.why}`)
      else look(`Có chữ "${rule.word}": ${rule.word === 'hoa hồng' ? 'nếu nói về tiền hoa hồng thì bỏ' : rule.why}`)
    }
  }
  return flags
}

// ---------------------------------------------------------------------------
// Draft against the file

const CHOICE_WORDS = /(?:phương án|option|lựa chọn|opt|pa)\s*[.:]?\s*(?:0?[12]|i{1,2}|a|b)(?![\p{L}\d])/giu
const clock = (h: string, m?: string) => `${Number(h)}:${m ?? '00'}`
export function timesIn(text: string): Set<string> {
  return new Set([...text.matchAll(/(?<!\d)([01]?\d|2[0-4])\s?(?:[:hg]\s?([0-5]\d)|h(?![\p{L}\d]))/giu)].map((m) => clock(m[1], m[2])))
}

/** Names of places written in the draft ("Tháp Bà Ponagar"): two capitalised words or more. */
export function properNames(text: string): string[] {
  return (text.match(/\p{Lu}[\p{L}\d]*(?:\s+\p{Lu}[\p{L}\d]*)+/gu) ?? []).filter((n) => n.split(/\s+/).length >= 2)
}

export function strangeNames(texts: PublicText[], foldedFile: string): string[] {
  const fileWords = squeeze(foldedFile)
  const strange = new Set<string>()
  for (const name of texts.flatMap((t) => properNames(t.text))) {
    const folded = squeeze(foldAccents(name))
    // The first word may only be the capital that starts the sentence ("Tham Tràng An").
    if (!contains(fileWords, folded) && !contains(fileWords, folded.split(' ').slice(1).join(' '))) strange.add(name)
  }
  return [...strange]
}
export const strangeNamesMessage = (names: string[]) => `Tên không thấy trong file: ${names.slice(0, 8).join(', ')}. Xem AI có thêm hay viết lại tên không.`

export function readableProblem(code: string, path: string): string {
  if (code === 'too_small') return path === 'itinerary' || path.endsWith('.steps') ? 'Chưa có dòng nào.' : path === 'audiences' ? 'Chọn ít nhất một nhóm khách.' : 'Còn trống, cần điền.'
  if (code === 'too_big') return 'Dài quá mức cho phép, rút ngắn lại.'
  return 'Chưa hợp lệ.'
}

/** What Admin itself would refuse when saving this programme. */
export function saveProblems(content: DraftProgram['content'], index: number | null): ProgramFlag[] {
  const parsed = programContentSchema.safeParse(content)
  if (parsed.success) return []
  return parsed.error.issues.map((issue) => {
    const path = issue.path.join('.')
    return { level: 'red', kind: 'missing', tour: index, field: fieldName(path), path, message: issue.code === 'custom' ? issue.message : readableProblem(issue.code ?? '', path) }
  })
}

export const words = (text: string) => new Set(squeeze(foldAccents(text)).split(' ').filter((w) => w.length > 1 && !/^(ngay|dem|hai|phong|\d+n\d*d?)$/.test(w)))
export function overlap(a: Set<string>, b: Set<string>) {
  const both = [...a].filter((x) => b.has(x)).length
  return a.size && b.size ? both / Math.min(a.size, b.size) : 0
}

export function findSimilarProgram(content: Pick<DraftProgram['content'], 'title' | 'route' | 'days'>, existing: ExistingProgramRef[]): ExistingProgramRef | null {
  const scored = existing
    .filter((p) => p.days === content.days)
    .map((p) => ({ p, score: Math.max(overlap(words(content.route), words(p.route)), 0) * 0.6 + overlap(words(content.title), words(p.title)) * 0.4 }))
    .sort((a, b) => b.score - a.score)
  return scored[0] && scored[0].score >= 0.75 ? scored[0].p : null
}

function checkOne(index: number, draft: DraftProgram, ai: AiProgram | null, sources: SourceText[], match: ExistingProgramRef | null, hiddenNames: string[]): ProgramFlag[] {
  const { content } = draft
  const flags: ProgramFlag[] = [...saveProblems(content, index), ...scanPublicText(content, privateNames(ai, hiddenNames), index)]
  const look = (path: string, message: string) => flags.push({ level: 'yellow', kind: 'check', tour: index, field: fieldName(path), path, message })
  const corpus = buildCorpus(sources)
  const sourceText = sources.map((s) => s.text).join('\n')

  if (content.itinerary.length !== content.days) look('days', `Ghi ${content.days} ngày nhưng lịch trình có ${content.itinerary.length} ngày.`)
  if (!new RegExp(`(^|\\D)0?${content.days}\\s*(ngày|n)`, 'iu').test(content.duration)) look('duration', `Chữ "${content.duration}" không khớp với số ngày ${content.days}.`)
  if (ai) {
    const duration = verifyQuote(ai.durationQuote, corpus)
    if (duration === 'not_found' || duration === 'missing') look('days', 'Không tìm thấy trong file câu ghi thời lượng: xem lại số ngày.')
    else if (duration === 'found' && !numbersInText(ai.durationQuote ?? '').some((n) => Number(n) === ai.days)) look('days', `Câu trong file là "${ai.durationQuote}": xem lại số ngày.`)
    ai.itinerary.forEach((day, i) => {
      if (verifyQuote(day.dayQuote, corpus) === 'not_found') look(`itinerary.${i}.title`, 'Không tìm thấy dòng tiêu đề của ngày này trong file.')
      day.steps.forEach((step) => {
        if (step.choices.length > 1 && ['not_found', 'missing'].includes(verifyQuote(step.choicesQuote, corpus))) look(`itinerary.${i}.title`, `Lựa chọn "${clip(step.choices[0].title, 60)}": không tìm thấy câu tương ứng trong file, xem file có thật sự cho chọn không.`)
      })
    })
    ai.uncertainties.slice(0, 12).forEach((note) => flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'AI chưa chắc', message: clip(note, 300) }))
    if (ai.priceTablesFound) flags.push({ level: 'info', tour: index, field: 'Giá', message: 'File có bảng giá. AI không chép giá; ô Giá tham khảo để trống cho anh chị điền sau.' })
  }

  if (corpus.hasText) {
    const inFile = timesIn(sourceText)
    content.itinerary.forEach((day, i) =>
      day.steps.forEach((step, j) => {
        const odd = [...timesIn(step.time)].filter((t) => !inFile.has(t))
        if (odd.length) look(`itinerary.${i}.steps.${j}.time`, `Giờ "${step.time}" không có trong file.`)
      }),
    )
    const guests = content.groupSize.match(/\d+/g) ?? []
    const known = new Set(numbersInText(sourceText).map(Number))
    if (guests.some((n) => !known.has(Number(n)))) look('groupSize', `Số trong "${content.groupSize}" không có trong file.`)
    const marks = [...new Set([...sourceText.matchAll(CHOICE_WORDS)].map((m) => m[0].trim()))]
    if (marks.length > 1 && !content.options.length && !content.itinerary.some((d) => d.steps.some((s) => (s.choices?.length ?? 0) > 1))) {
      look('itinerary', `File có "${marks.slice(0, 2).join('", "')}" nhưng bản nháp chưa có lựa chọn nào: xem AI có bỏ sót không.`)
    }
    const strange = strangeNames(publicTexts(content).filter((t) => /^(route|itinerary|includes)/.test(t.path)), corpus.folded)
    if (strange.length) look('itinerary', strangeNamesMessage(strange))
  } else {
    flags.push({ level: 'yellow', kind: 'check', tour: index, field: 'File gốc', message: 'File là ảnh nên máy không tự đối chiếu được: so bằng mắt với file gốc (giờ, điểm đến, số ngày).' })
  }
  if (match) look('title', `Giống chương trình đang có "${match.title}". Nếu trùng thì từ chối bản này.`)
  if (!content.groupSize.trim()) flags.push({ level: 'info', tour: index, field: 'Quy mô đoàn', path: 'groupSize', message: 'Để trống. Có thể ghi như "Nhóm doanh nghiệp 40 khách", "Nhóm 3 gia đình".' })
  return flags
}

/** `reviewed` = the version the reviewer edited; without it the AI's own draft is checked. */
export function checkPrograms(
  extraction: AiProgramExtraction,
  reviewed: ReviewedPrograms | null,
  sources: SourceText[],
  existing: ExistingProgramRef[],
  options: { hiddenNames: string[] },
): Omit<ProgramChecks, 'checkedAt'> {
  const drafts = (reviewed ?? reviewedOf(extraction)).programs
  const flags: ProgramFlag[] = []
  if (extraction.fileNote?.trim()) flags.push({ level: 'info', tour: null, field: 'Về file', message: clip(extraction.fileNote, 400) })
  const rawItems = drafts.map((draft, index) => {
    const match = findSimilarProgram(draft.content, existing)
    flags.push(...checkOne(index, draft, extraction.programs[index] ?? null, sources, match, options.hiddenNames))
    return { content: draft.content as ProgramContent, clientName: draft.clientName, match }
  })
  return { flags: withoutRepeats(flags), rawItems, quoteCheck: quoteCheckOf(sources) }
}

export function withoutRepeats(flags: ProgramFlag[]): ProgramFlag[] {
  const seen = new Set<string>()
  return flags.filter((f) => {
    const key = `${f.tour}|${f.path ?? f.field}|${f.message}`
    return seen.has(key) ? false : Boolean(seen.add(key))
  })
}

export function quoteCheckOf(sources: SourceText[]): ProgramChecks['quoteCheck'] {
  const readable = sources.filter((s) => s.text.trim()).length
  return readable === 0 ? 'none' : readable < sources.length ? 'partial' : 'text'
}
