import { describe, expect, it } from 'vitest'
import type { AiProgram, AiProgramExtraction } from '@/lib/ai-import/custom-tours/ai-schema'
import { aiProgramExtractionSchema } from '@/lib/ai-import/custom-tours/ai-schema'
import { checkPrograms, clip, fieldName, findSimilarProgram, reviewedOf, scanPublicText, toDraftProgram, webTime, type ProgramFlag } from '@/lib/ai-import/custom-tours/checks'
import { programGate } from '@/lib/ai-import/custom-tours/decide'
import { flagKind, isTickable, type SourceText } from '@/lib/ai-import/group-tours/checks'
import { flagKey } from '@/lib/ai-import/job-model'
import { contentOf } from '@/lib/custom-tour/programs-store'
import { programContentSchema } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'

const FILE = `KẾ HOẠCH CHƯƠNG TRÌNH: HẢI PHÒNG – NAM ĐỊNH – NINH BÌNH
Thời gian: 2 Ngày 1 Đêm (21/03/2026 – 22/03/2026). Đơn vị: Công ty TNHH Sao Biển Việt Nam, 33 khách
NGÀY 01: HẢI PHÒNG – NAM ĐỊNH – CÚC PHƯƠNG (Ăn Trưa, Tối)
- 06:30: Xe đón đoàn đi Nam Định.
- 12:00: Ăn trưa tại Nhà hàng Hiếu Đỏ (200k/suất).
OPTION 1: "ẤM CÚNG"
- 18:30 – 20:15: Tiệc nướng BBQ, hát cho nhau nghe.
OPTION 2: "CHUYÊN NGHIỆP"
- 18:30 – 20:15: Gala Dinner có sân khấu.
NGÀY 02 (22/03): CÚC PHƯƠNG – CỐ ĐÔ HOA LƯ – HẢI PHÒNG
- 10:30: Tham quan Cố đô Hoa Lư.
Option 1: 2.550.000 VNĐ/Khách`
const sources: SourceText[] = [{ name: 'a.docx', kind: 'docx', text: FILE }]

const good: AiProgram = {
  title: 'Nam Định – Ninh Bình về nguồn và lửa trại 2 ngày 1 đêm',
  subtitle: null,
  route: 'Hải Phòng – Nam Định – Ninh Bình',
  days: 2,
  nights: 1,
  durationQuote: 'Thời gian: 2 Ngày 1 Đêm',
  region: 'miền bắc',
  audiences: ['Doanh nghiệp', 'Không có'],
  themes: ['Về nguồn', 'Lửa trại'],
  departFrom: 'Hải Phòng',
  transport: 'Xe du lịch 35 chỗ',
  stay: '1 đêm khu nghỉ dưỡng khoáng nóng ở Cúc Phương',
  groupSize: 'Nhóm doanh nghiệp 33 khách',
  groupSizeQuote: '33 khách',
  summary: 'Đoàn dâng hương ở Nam Định, nghỉ đêm ở Cúc Phương và thăm Cố đô Hoa Lư.',
  highlights: [{ title: 'Đêm lửa trại', text: 'Đoàn quây quần bên lửa trại.' }],
  itinerary: [
    {
      title: 'Ngày 1: Hải Phòng – Nam Định – Cúc Phương',
      meals: 'Ăn trưa, tối',
      dayQuote: 'NGÀY 01: HẢI PHÒNG – NAM ĐỊNH – CÚC PHƯƠNG',
      steps: [
        { time: '06:30', text: 'Xe đón đoàn đi Nam Định.', choices: [], choicesQuote: null },
        { time: '12:00', text: 'Ăn trưa tại nhà hàng địa phương.', choices: [], choicesQuote: null },
        {
          time: '18:30-20:15',
          text: 'Buổi tối đoàn chọn một trong hai kịch bản:',
          choices: [{ title: 'Tiệc nướng ấm cúng', text: 'Hát cho nhau nghe.' }, { title: 'Gala Dinner', text: 'Có sân khấu.' }],
          choicesQuote: 'OPTION 1: "ẤM CÚNG"',
        },
      ],
    },
    { title: 'Ngày 2: Cúc Phương – Cố đô Hoa Lư – Hải Phòng', meals: null, dayQuote: 'NGÀY 02 (22/03): CÚC PHƯƠNG', steps: [{ time: '10:30', text: 'Tham quan Cố đô Hoa Lư.', choices: [], choicesQuote: null }] },
  ],
  options: [],
  includes: ['Bảo hiểm du lịch.'],
  excludes: ['Chi phí cá nhân.'],
  notes: [],
  clientName: 'Công ty TNHH Sao Biển Việt Nam',
  clientMentions: ['Sao Biển'],
  travelDates: '21–22/03/2026',
  partnerNames: ['Nhà hàng Hiếu Đỏ', 'Rừng Xanh Mineral Retreat'],
  flightNumbers: [],
  priceTablesFound: true,
  uncertainties: [],
}
const extractionOf = (patch: Partial<AiProgram> = {}): AiProgramExtraction => ({ programs: [{ ...good, ...patch }], fileNote: null })
const check = (patch: Partial<AiProgram> = {}, hiddenNames: string[] = [], src = sources) => checkPrograms(extractionOf(patch), null, src, [], { hiddenNames })
const reds = (flags: ProgramFlag[]) => flags.filter((f) => f.level === 'red')

describe('AI answer → programme draft', () => {
  it('fits the form of Admin, with the choice of the evening kept as one line with two choices', () => {
    expect(aiProgramExtractionSchema.safeParse(extractionOf()).success).toBe(true)
    const { content, clientName } = toDraftProgram(good)
    expect(programContentSchema.safeParse(content).success).toBe(true)
    expect(content).toMatchObject({ duration: '2 ngày 1 đêm', region: 'Miền Bắc', audiences: ['Doanh nghiệp'], image: { src: '' } })
    expect(content.referencePrice).toBeUndefined()
    expect(content.itinerary[0].steps[2]).toMatchObject({ time: '18h30 – 20h15', choices: [{ title: 'Tiệc nướng ấm cúng' }, { title: 'Gala Dinner' }] })
    expect(content.itinerary[0].steps[0]).not.toHaveProperty('choices')
    expect(clientName).toBe('Công ty TNHH Sao Biển Việt Nam, 21–22/03/2026')
  })
  it('never fails on a long or odd answer: cuts at a word and drops a lone choice', () => {
    const long = 'Tham quan Cố đô Hoa Lư '.repeat(60)
    const { content } = toDraftProgram({ ...good, days: 99, summary: long, itinerary: [{ ...good.itinerary[0], steps: [{ time: null, text: long, choices: [{ title: 'Một mình', text: null }], choicesQuote: null }] }] })
    expect(content.days).toBe(30)
    expect(content.summary.length).toBeLessThanOrEqual(700)
    expect(long.startsWith(content.summary)).toBe(true)
    expect(content.itinerary[0].steps[0].choices).toBeUndefined()
    expect(clip('một hai ba', 7)).toBe('một hai')
    expect(webTime('Sáng')).toBe('Sáng')
    expect(webTime('6h30 - 7h00')).toBe('06h30 – 07h00')
  })
})

describe('a clean draft', () => {
  it('has nothing to fix and may be imported', () => {
    const result = check()
    expect(result.flags.filter((f) => f.level !== 'info')).toEqual([])
    expect(programGate(result.flags, 0, []).ok).toBe(true)
    expect(result.flags.some((f) => f.field === 'Giá')).toBe(true)
  })
  it('no leak is seen in the programmes already on the website', () => {
    const flags = sampleProgramsSeed.flatMap((p) => scanPublicText(contentOf(p) as never, { clients: [], partners: [], flights: [] }))
    expect(flags.map((f) => `${f.field}: ${f.message}`)).toEqual([])
  })
})

describe('privacy: must be fixed, never ticked away', () => {
  const leakIn = (summary: string, hidden: string[] = []) => reds(check({ summary }, hidden).flags)
  it.each([
    ['money', 'Bữa trưa 200k/suất.'],
    ['money', 'Trọn gói 2.550.000 mỗi người.'],
    ['money', 'Chỉ từ 1,5 triệu/khách.'],
    ['full customer name', 'Hành trình của Công ty TNHH Sao Biển Việt Nam.'],
    ['short customer name', 'Hành trình của tập thể SAO BIỂN.'],
    ['partner restaurant', 'Ăn trưa tại nhà hàng Hiếu Đỏ.'],
    ['partner resort', 'Nghỉ tại Rừng Xanh Mineral Retreat.'],
    ['travel date', 'Khởi hành 21/03/2026.'],
    ['flight', 'Bay chuyến VJ734 đi Nha Trang.'],
    ['phone', 'Liên hệ 0912 345 678.'],
    ['link', 'Xem tại www.abc-resort.com.'],
  ])('%s: %s', (_kind, text) => {
    const leaks = leakIn(text)
    expect(leaks.length).toBeGreaterThan(0)
    expect(leaks[0]).toMatchObject({ kind: 'leak', path: 'summary', field: 'Đoạn giới thiệu' })
    const gate = programGate(leaks, 0, leaks.map(flagKey))
    expect(gate.ok).toBe(false)
  })
  it.each(['Dãy núi hình thành 250 triệu năm trước.', 'Đỉnh cao 3.143m, đường dài 150 km.', 'Hỗ trợ 24/7, mừng Quốc khánh 2/9.', 'Biển Sao đón đoàn.', 'Rừng Cúc Phương xanh mát.'])('is not a leak: %s', (text) => {
    expect(leakIn(text)).toEqual([])
  })
  it('names typed in by staff count too, and the choice texts are read', () => {
    expect(leakIn('Chuyến đi của lớp Bằng Lăng.', ['Bằng Lăng'])).toHaveLength(1)
    const itinerary = structuredClone(good.itinerary)
    itinerary[0].steps[2].choices[1].text = 'Gói 350k/người.'
    expect(reds(check({ itinerary }).flags)[0]).toMatchObject({ path: 'itinerary.0.steps.2.choices.1.text', field: 'Ngày 1, dòng 3, lựa chọn 2' })
  })
  it('a rose garden is not a commission', () => {
    const flags = check({ summary: 'Dạo vườn hoa hồng.' }).flags.filter((f) => f.path === 'summary')
    expect(flags.map(flagKind)).toEqual(['check'])
  })
})

describe('compared with the file', () => {
  const looks = (patch: Partial<AiProgram>, src = sources) => check(patch, [], src).flags.filter(isTickable).map((f) => f.message)
  it('warns when the choice in the file was lost', () => {
    const itinerary = structuredClone(good.itinerary)
    itinerary[0].steps[2].choices = []
    expect(looks({ itinerary }).join()).toContain('chưa có lựa chọn nào')
  })
  it('warns about days, times, guests and place names that are not in the file', () => {
    expect(looks({ days: 3, nights: 2 }).join()).toMatch(/3 ngày nhưng lịch trình có 2 ngày[\s\S]*xem lại số ngày/)
    const itinerary = structuredClone(good.itinerary)
    itinerary[1].steps[0] = { ...itinerary[1].steps[0], time: '09:15', text: 'Tham quan Hang Múa Vàng.' }
    const messages = looks({ itinerary, groupSize: 'Nhóm doanh nghiệp 40 khách' }).join()
    expect(messages).toContain('"09h15" không có trong file')
    expect(messages).toContain('"Nhóm doanh nghiệp 40 khách" không có trong file')
    expect(messages).toContain('Hang Múa Vàng')
  })
  it('a photo cannot be compared by code: one reminder', () => {
    const result = check({}, [], [{ name: 'a.jpg', kind: 'image', text: '' }])
    expect(result.quoteCheck).toBe('none')
    expect(result.flags.filter(isTickable).map((f) => f.field)).toEqual(['File gốc'])
  })
  it('ticking what was compared opens the import', () => {
    const flags = check({ groupSize: 'Nhóm doanh nghiệp 40 khách' }).flags
    expect(programGate(flags, 0, []).reason).toContain('đã đối chiếu')
    expect(programGate(flags, 0, flags.map(flagKey)).ok).toBe(true)
  })
})

describe('the reviewer edits', () => {
  it('an empty box is named and blocks until filled', () => {
    const reviewed = reviewedOf(extractionOf())
    reviewed.programs[0].content.transport = ''
    const { flags, rawItems } = checkPrograms(extractionOf(), reviewed, sources, [], { hiddenNames: [] })
    expect(reds(flags)).toEqual([expect.objectContaining({ kind: 'missing', path: 'transport', field: 'Phương tiện', message: 'Còn trống, cần điền.' })])
    expect(programGate(flags, 0, []).ok).toBe(false)
    expect(rawItems[0].content.transport).toBe('')
  })
  it('names boxes in words', () => {
    expect(fieldName('itinerary.1.steps.0.time')).toBe('Ngày 2, dòng 1')
    expect(fieldName('includes.3')).toBe('Bao gồm 4')
  })
})

describe('look-alike', () => {
  const existing = sampleProgramsSeed.map((p) => ({ id: p.slug, slug: p.slug, title: p.title, route: p.route, days: p.days }))
  it('finds the same programme and leaves a different one alone', () => {
    const same = existing[3]
    expect(findSimilarProgram(same, existing)?.id).toBe(same.id)
    expect(findSimilarProgram({ title: 'Côn Đảo tâm linh', route: 'Hải Phòng – Côn Đảo', days: 3 }, existing)).toBeNull()
  })
})
