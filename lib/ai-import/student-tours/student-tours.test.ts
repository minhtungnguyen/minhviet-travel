import { describe, expect, it } from 'vitest'
import { programGate } from '@/lib/ai-import/custom-tours/decide'
import type { ProgramFlag } from '@/lib/ai-import/custom-tours/checks'
import { isTickable, type SourceText } from '@/lib/ai-import/group-tours/checks'
import { flagKey } from '@/lib/ai-import/job-model'
import { aiStudentExtractionSchema, type AiStudentExtraction, type AiStudentProgram } from '@/lib/ai-import/student-tours/ai-schema'
import { checkStudentPrograms, reviewedStudentProgramsSchema, reviewedStudentsOf, scanStudentText, studentFieldName, studentTime, toStudentDraft } from '@/lib/ai-import/student-tours/checks'
import { studentPrograms } from '@/lib/student-tours/programs-store'
import { studentProgramContentSchema } from '@/lib/student-tours/student-tours-content'
import { studentToursContentSeed } from '@/lib/student-tours/student-tours-seed'

const FILE = `UBND QUẬN HOA MAI, HẢI PHÒNG – TRƯỜNG THCS SAO MAI
KẾ HOẠCH tổ chức hoạt động trải nghiệm cho học sinh khối 8, thời gian 01 ngày (15/03/2026)
Mục đích: Giúp học sinh hiểu truyền thuyết An Dương Vương.
Giáo viên phụ trách: Cô Nguyễn Thị Bưởi, lớp 8A2
- 06:30: Xe đón học sinh tại trường, đi Cổ Loa.
- 08:30: Tham quan thành Cổ Loa.
- 12:00: Ăn trưa tại Nhà hàng Cây Khế (80.000đ/suất)
- 14:00 – 15:30: Phương án 1: Bắn nỏ. Phương án 2: Làm gốm.
- 17:30: Về đến trường.`
const sources: SourceText[] = [{ name: 'a.docx', kind: 'docx', text: FILE }]

const good: AiStudentProgram = {
  title: 'Một ngày ở thành Cổ Loa',
  subtitle: 'Lịch sử và trò chơi',
  level: 'thcs',
  grades: 'Lớp 8',
  gradesQuote: 'học sinh khối 8',
  days: 1,
  nights: 0,
  durationQuote: 'thời gian 01 ngày',
  route: 'Hải Phòng – Cổ Loa',
  tone: 'heritage',
  tags: [{ label: 'Lịch sử', tone: 'heritage' }],
  summary: 'Học sinh thăm thành Cổ Loa và tìm hiểu truyền thuyết An Dương Vương.',
  goals: ['Hiểu truyền thuyết An Dương Vương.'],
  goalsQuote: 'Giúp học sinh hiểu truyền thuyết An Dương Vương.',
  highlights: ['Tham quan thành Cổ Loa.'],
  schedule: [
    { day: 1, time: '6h30', title: 'Đón học sinh tại trường', description: null },
    { day: 1, time: '08:30', title: 'Tham quan thành Cổ Loa', description: null },
    { day: 1, time: '12:00', title: 'Ăn trưa tại nhà hàng địa phương', description: null },
    { day: 1, time: '14:00-15:30', title: 'Hoạt động trải nghiệm', description: 'Nhà trường chọn một trong hai: bắn nỏ hoặc làm gốm.' },
    { day: 1, time: '17:30', title: 'Về đến trường', description: null },
  ],
  services: ['Xe du lịch.', 'Bảo hiểm du lịch.'],
  schoolName: 'Trường THCS Sao Mai',
  schoolMentions: ['THCS Sao Mai'],
  teacherNames: ['Nguyễn Thị Bưởi'],
  travelDates: '15/03/2026, 180 học sinh',
  partnerNames: ['Nhà hàng Cây Khế'],
  priceTablesFound: true,
  uncertainties: [],
}
const extractionOf = (patch: Partial<AiStudentProgram> = {}): AiStudentExtraction => ({ programs: [{ ...good, ...patch }], fileNote: null })
const check = (patch: Partial<AiStudentProgram> = {}, hiddenNames: string[] = [], existing: Parameters<typeof checkStudentPrograms>[3] = [], src = sources) =>
  checkStudentPrograms(extractionOf(patch), null, src, existing, { hiddenNames })
const reds = (flags: ProgramFlag[]) => flags.filter((f) => f.level === 'red')
const looks = (flags: ProgramFlag[]) => flags.filter(isTickable).map((f) => f.path)

describe('AI answer → student programme', () => {
  it('fits the form of Admin and keeps school and dates inside', () => {
    expect(aiStudentExtractionSchema.safeParse(extractionOf()).success).toBe(true)
    const { content, clientName } = toStudentDraft(good)
    expect(studentProgramContentSchema.safeParse(content).success).toBe(true)
    expect(content).toMatchObject({ level: 'thcs', duration: '1 ngày', coverKind: 'none', gallery: [], posterUrl: '' })
    expect(content.schedule[0].time).toBe('06:30')
    expect(content.schedule[3].time).toBe('14:00 – 15:30')
    expect(clientName).toBe('Trường THCS Sao Mai, 15/03/2026, 180 học sinh')
    expect(reviewedStudentProgramsSchema.safeParse(reviewedStudentsOf(extractionOf())).success).toBe(true)
  })
  it('writes days the way the website splits them, and half a day', () => {
    const { content } = toStudentDraft({ ...good, days: 2, nights: 1, schedule: [{ day: 1, time: '06:30', title: 'Đi', description: null }, { day: 2, time: null, title: 'Về', description: null }] })
    expect(content).toMatchObject({ duration: '2 ngày 1 đêm' })
    expect(content.schedule.map((s) => s.time)).toEqual(['N1 · 06:30', 'N2'])
    expect(toStudentDraft({ ...good, days: 0.5 }).content.duration).toBe('Nửa ngày')
    expect([studentTime('Sáng'), studentTime('7h30 - 9h'), studentTime(null)]).toEqual(['Sáng', '07:30 – 09:00', ''])
  })
  it('an unknown level or missing time must be filled in, and more than 24 rows is never cut in silence', () => {
    const rows = Array.from({ length: 30 }, () => ({ day: 1, time: null, title: 'Tham quan', description: null }))
    const result = check({ level: 'mau-giao', schedule: rows })
    const paths = reds(result.flags).map((f) => f.path)
    expect(paths).toContain('level')
    expect(paths).toContain('schedule')
    expect(result.rawItems[0].content.schedule).toHaveLength(30)
    expect(reds(check({ schedule: rows.slice(0, 1) }).flags).map((f) => f.path)).toEqual(['schedule.0.time'])
  })
})

describe('a clean draft', () => {
  it('has nothing to fix and may be imported', () => {
    const { flags } = check()
    expect(flags.filter((f) => f.level !== 'info')).toEqual([])
    expect(programGate(flags, 0, []).ok).toBe(true)
  })
  it('no leak is seen in the programmes already on the website', () => {
    const flags = studentToursContentSeed.programs.items.flatMap((p) => scanStudentText(studentPrograms.contentOf(p), null, [], 0))
    expect(reds(flags).map((f) => `${f.field}: ${f.message}`)).toEqual([])
  })
})

describe('privacy: must be fixed, never ticked away', () => {
  it.each([
    'Chương trình của Trường THCS Sao Mai.',
    'Chương trình của trường tiểu học Hoa Sen.',
    'Đón đoàn THPT Lê Lợi.',
    'TRƯỜNG THCS HOA SEN đi Cổ Loa.',
    'Học sinh Sao Mai tham quan.',
    'Dành cho lớp 8A2.',
    'Nhóm 10A1 thuyết trình.',
    'Dành cho lớp 3A.',
    'Thầy giáo Trần Văn Ổi dẫn đoàn.',
    'Cùng cô giáo Bưởi làm gốm.',
    'GVCN: Lê Thị Na.',
    'Nguyễn Thị Bưởi phụ trách.',
    'Ăn trưa tại Nhà hàng Cây Khế.',
    'Suất ăn 80.000đ.',
    'Đi ngày 15/03/2026.',
    'An toàn tuyệt đối cho học sinh.',
    'Hài lòng 100%.',
    'Cam kết đúng giờ.',
  ])('%s', (summary) => {
    const leaks = reds(check({ summary }).flags)
    expect(leaks[0]).toMatchObject({ kind: 'leak', path: 'summary' })
    expect(programGate(leaks, 0, leaks.map(flagKey)).ok).toBe(false)
  })
  it.each([
    'Đón học sinh tại trường, thầy cô điểm danh.',
    'Học sinh THCS và THPT cùng tham gia.',
    'Dành cho lớp 6 đến lớp 9.',
    'Chương trình 2N1Đ, có phim 3D.',
    'Giáo viên chủ nhiệm đi cùng.',
    'Tắm biển Cô Tô, thăm suối Cô Tiên.',
    'Thầy cô và Ban giám hiệu đi cùng.',
  ])('is not a leak: %s', (summary) => {
    expect(reds(check({ summary }).flags)).toEqual([])
  })
  it('asks about a university, which may be the place visited, and about "cô Lan"', () => {
    for (const summary of ['Tham quan Đại học Hoa Mai.', 'Làm gốm cùng cô Lan.']) {
      const { flags } = check({ summary })
      expect(reds(flags)).toEqual([])
      expect(looks(flags)).toContain('summary')
    }
  })
  it('names typed in by staff count too', () => {
    expect(reds(check({ summary: 'Chuyến đi của Bằng Lăng.' }, ['Bằng Lăng']).flags)).toHaveLength(1)
  })
})

describe('against the file', () => {
  it('points at a time, a quote or a place that is not there', () => {
    expect(looks(check({ schedule: [{ ...good.schedule[0], time: '05:15' }] }).flags)).toEqual(['schedule.0.time'])
    expect(looks(check({ durationQuote: 'Hai ngày một đêm' }).flags)).toEqual(['duration'])
    expect(looks(check({ highlights: ['Thăm Vịnh Hạ Long.'] }).flags)).toEqual(['schedule'])
    expect(looks(check({ goalsQuote: 'Rèn tính tự lập cho các em' }).flags)).toEqual(['goals'])
  })
  it('the level must fit the grades, the length must fit the schedule', () => {
    expect(looks(check({ level: 'tieu-hoc' }).flags)).toEqual(['grades'])
    expect(looks(check({ days: 2, nights: 1 }).flags)).toContain('duration')
  })
  it('says when the file has no goals, without inventing any', () => {
    const { flags, rawItems } = check({ goals: [], goalsQuote: null })
    expect(rawItems[0].content.goals).toEqual([])
    expect(flags.find((f) => f.path === 'goals')?.level).toBe('info')
  })
  it('a photo of a poster is compared by eye', () => {
    const { flags, quoteCheck } = check({}, [], [], [{ name: 'a.jpg', kind: 'image', text: '' } as SourceText])
    expect(quoteCheck).toBe('none')
    expect(flags.some((f) => f.field === 'File gốc')).toBe(true)
  })
  it('finds the same programme already in Admin, with or without a route', () => {
    const same = { id: 'x', slug: 'co-loa', title: 'Một ngày ở thành Cổ Loa', route: '', duration: '1 ngày' }
    expect(check({}, [], [same]).rawItems[0].match?.id).toBe('x')
    expect(check({}, [], [{ ...same, title: 'Làng gốm Bát Tràng' }]).rawItems[0].match).toBeNull()
    expect(check({}, [], [{ ...same, duration: '2 ngày 1 đêm' }]).rawItems[0].match).toBeNull()
  })
})

it('names boxes the way the form does', () => {
  expect([studentFieldName('schedule.3.title'), studentFieldName('goals.0'), studentFieldName('title')]).toEqual(['Lịch trình, dòng 4', 'Mục tiêu bài học, dòng 1', 'Tên chương trình'])
})
