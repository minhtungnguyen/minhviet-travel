import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiProgramExtraction } from '@/lib/ai-import/custom-tours/ai-schema'
import { checkPrograms, type ReviewedPrograms } from '@/lib/ai-import/custom-tours/checks'
import type { AiStudentExtraction } from '@/lib/ai-import/student-tours/ai-schema'
import { checkStudentPrograms, type ReviewedStudentPrograms } from '@/lib/ai-import/student-tours/checks'
import { flagKey, type AiImportJob, type JobOptions } from '@/lib/ai-import/job-model'
import type { SourceText } from '@/lib/ai-import/group-tours/checks'

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  permissions: new Set<string>(),
  job: null as unknown,
  items: [] as Record<string, unknown>[],
  writes: [] as { table: string; kind: string; value: Record<string, unknown> }[],
  created: [] as { content: { title: string } }[],
  sqlMissing: false,
}))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/shared/auth/session', () => ({ resolveActor: async () => ({ userId: 'me', organizationId: 'o' }), hasPermission: (_: unknown, p: string) => h.permissions.has(p) }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: vi.fn() }))
vi.mock('@/lib/cms/page-content', () => ({ cmsWebsiteId: () => 'w' }))
vi.mock('@/lib/ai-import/items', () => ({ listItems: async () => ({ ready: true, items: h.items }), logEvent: vi.fn() }))
vi.mock('@/lib/ai-import/jobs', () => ({
  getJob: async () => h.job,
  runProgramChecks: async (e: AiProgramExtraction, r: ReviewedPrograms | null, s: SourceText[], o: JobOptions) => ({ ...checkPrograms(e, r, s, [], { hiddenNames: o.hiddenNames }), checkedAt: '' }),
  runStudentProgramChecks: async (e: AiStudentExtraction, r: ReviewedStudentPrograms | null, s: SourceText[], o: JobOptions) => ({ ...checkStudentPrograms(e, r, s, [], { hiddenNames: o.hiddenNames }), checkedAt: '' }),
}))
vi.mock('@/lib/student-tours/programs-store', () => ({
  LOAD_STUDENT_PROGRAMS_FIRST: 'nạp trước',
  studentPrograms: { table: 'student_tour_programs', createDraft: async (_: unknown, __: string, input: { content: { title: string } }) => (h.created.push(input), { id: 'hs1', slug: 's' }) },
}))
vi.mock('@/lib/custom-tour/programs-store', () => ({
  PROGRAMS_TABLE: 'custom_tour_programs',
  LOAD_BUILT_INS_FIRST: 'nạp trước',
  createProgramDraft: async (_: unknown, __: string, input: { content: { title: string } }) => (h.created.push(input), { id: 'p1', slug: 's' }),
}))
vi.mock('@/shared/supabase/server-client', () => ({
  getServerSupabaseClient: async () => ({
    from: (table: string) => {
      const answer = () => (h.sqlMissing && table === 'ai_import_items' ? { data: null, error: { code: '42703', message: 'x' } } : { data: table.endsWith('_tour_programs') ? { draft: h.created.at(-1)?.content } : { id: 'i1' }, error: null })
      const q: Record<string, unknown> = {
        select: () => q, eq: () => q, neq: () => q, limit: () => q,
        insert: (value: Row) => (h.writes.push({ table, kind: 'insert', value }), q),
        update: (value: Row) => (h.writes.push({ table, kind: 'update', value }), q),
        single: async () => answer(), maybeSingle: async () => answer(),
        then: (ok: (v: unknown) => unknown) => Promise.resolve(answer()).then(ok),
      }
      return q
    },
  }),
}))

import { importProgramAction, rejectProgramAction, saveProgramReviewAction } from '@/app/admin/nhap-ai/program-actions'

const ID = '11111111-1111-4111-8111-111111111111'
const sources: SourceText[] = [{ name: 'a.docx', kind: 'docx', text: 'Thời gian: 1 ngày\nNGÀY 01: HẢI PHÒNG – ĐỒ SƠN\n- 08:00: Đoàn đi Đồ Sơn.\n- 12:00: Ăn trưa tại Nhà hàng Hiếu Đỏ' }]
const step = (time: string, text: string) => ({ time, text, choices: [], choicesQuote: null })
const extraction: AiProgramExtraction = {
  fileNote: null,
  programs: [{
    title: 'Đồ Sơn trong ngày', subtitle: null, route: 'Hải Phòng – Đồ Sơn', days: 1, nights: 0, durationQuote: 'Thời gian: 1 ngày', region: 'Hải Phòng – Cát Bà', audiences: ['Gia đình'], themes: ['Biển'],
    departFrom: 'Hải Phòng', transport: 'Xe du lịch', stay: 'Trong ngày', groupSize: null, groupSizeQuote: null, summary: 'Đoàn tắm biển và ăn trưa ở Đồ Sơn.', highlights: [{ title: 'Biển', text: 'Tắm biển Đồ Sơn.' }],
    itinerary: [{ title: 'Ngày 1: Hải Phòng – Đồ Sơn', meals: 'Ăn trưa', dayQuote: 'NGÀY 01: HẢI PHÒNG – ĐỒ SƠN', steps: [step('08:00', 'Đoàn đi Đồ Sơn.'), step('12:00', 'Ăn trưa tại Nhà hàng Hiếu Đỏ.')] }],
    options: [], includes: ['Xe du lịch.'], excludes: ['Chi phí cá nhân.'], notes: [], clientName: null, clientMentions: [], travelDates: null, partnerNames: ['Nhà hàng Hiếu Đỏ'], flightNumbers: [], priceTablesFound: false, uncertainties: [],
  }],
}

function setJob(patch: Row = {}) {
  const checks = checkPrograms(extraction, null, sources, [], { hiddenNames: [] })
  h.job = { id: ID, status: 'ready', productType: 'custom_tour', createdBy: 'other', programExtraction: extraction, programChecks: { ...checks, checkedAt: '' }, sourceTexts: sources, options: { hiddenNames: [], acknowledged: [] }, ...patch } as unknown as AiImportJob
}
const job = () => h.job as AiImportJob
/** What the browser sends after the reviewer removes the restaurant's name. */
function corrected() {
  const programs = structuredClone(job().programChecks!.rawItems)
  programs[0].content.itinerary[0].steps[1].text = 'Ăn trưa tại nhà hàng địa phương.'
  return programs
}
/** Save, then carry the saved columns back onto the job, as the page would after a reload. */
async function saveCorrected() {
  const programs = corrected()
  const acknowledged = checkPrograms(extraction, { programs } as ReviewedPrograms, sources, [], { hiddenNames: [] }).flags.map(flagKey)
  const result = await saveProgramReviewAction(ID, { programs, acknowledged, hiddenNames: '' })
  const saved = h.writes.at(-1)!.value
  h.job = { ...job(), options: saved.options, programChecks: saved.checks } as unknown
  return result
}

beforeEach(() => {
  h.permissions = new Set(['ai_import.approve', 'cms.page.update'])
  h.items = []
  h.writes = []
  h.created = []
  h.sqlMissing = false
  setJob()
})

describe('Tour thiết kế riêng từ AI', () => {
  it('does not import while a partner name is still in the text', async () => {
    const result = await importProgramAction(ID, 0)
    expect(result.ok).toBe(false)
    expect(h.created).toHaveLength(0)
    expect(h.writes).toHaveLength(0)
  })

  it('imports the corrected text as a draft, and never asks to publish', async () => {
    expect((await saveCorrected()).message).toContain('sẵn sàng')
    const result = await importProgramAction(ID, 0)
    expect(result).toMatchObject({ ok: true, tourIds: ['p1'] })
    expect(JSON.stringify(h.created[0].content)).not.toContain('Hiếu Đỏ')
    const items = h.writes.filter((w) => w.table === 'ai_import_items')
    expect(items[0].value).toMatchObject({ status: 'importing', write_mode: 'create_draft', publish_requested: false })
    expect(items[1].value).toMatchObject({ status: 'imported', target_program_id: 'p1', verify_status: 'ok' })
  })

  it('needs the reviewer right, the programme right, and someone other than the uploader', async () => {
    await saveCorrected()
    h.permissions = new Set(['cms.page.update'])
    expect((await importProgramAction(ID, 0)).ok).toBe(false)
    h.permissions = new Set(['ai_import.approve'])
    expect((await importProgramAction(ID, 0)).message).toContain('cms.page.update')
    h.permissions = new Set(['ai_import.approve', 'cms.page.update'])
    h.job = { ...job(), createdBy: 'me' }
    expect((await importProgramAction(ID, 0)).message).toContain('Nhờ người duyệt khác')
    expect(h.created).toHaveLength(0)
    h.permissions.add('ai_import.self_approve')
    expect((await importProgramAction(ID, 0)).ok).toBe(true)
  })

  it('refuses a second import and says when the SQL is missing', async () => {
    await saveCorrected()
    h.items = [{ id: 'i1', index: 0, status: 'imported', updatedAt: new Date().toISOString() }]
    expect((await importProgramAction(ID, 0)).message).toContain('đã được nhập')
    h.items = []
    h.sqlMissing = true
    expect((await importProgramAction(ID, 0)).message).toContain('SQL 0079')
    expect(h.created).toHaveLength(0)
  })

  it('blocks a hidden name the reviewer adds later, and rejects only with a reason', async () => {
    const result = await saveProgramReviewAction(ID, { programs: corrected(), acknowledged: [], hiddenNames: 'Đồ Sơn trong ngày' })
    expect(result.message).not.toContain('sẵn sàng')
    expect((await rejectProgramAction(ID, 0, '')).ok).toBe(false)
    expect((await rejectProgramAction(ID, 0, 'File không phải chương trình tour')).ok).toBe(true)
  })
})

describe('Tour học sinh từ AI', () => {
  const studentSources: SourceText[] = [{ name: 'b.docx', kind: 'docx', text: 'TRƯỜNG THCS SAO MAI, khối 8, thời gian 01 ngày\nMục đích: Hiểu truyền thuyết An Dương Vương.\n- 08:30: Tham quan thành Cổ Loa.' }]
  const student: AiStudentExtraction = {
    fileNote: null,
    programs: [{
      title: 'Một ngày ở thành Cổ Loa', subtitle: null, level: 'thcs', grades: 'Lớp 8', gradesQuote: 'khối 8', days: 1, nights: 0, durationQuote: 'thời gian 01 ngày', route: 'Cổ Loa', tone: 'heritage',
      tags: [{ label: 'Lịch sử', tone: 'heritage' }], summary: 'Học sinh Trường THCS Sao Mai thăm thành Cổ Loa.', goals: ['Hiểu truyền thuyết An Dương Vương.'], goalsQuote: 'Hiểu truyền thuyết An Dương Vương', highlights: [],
      schedule: [{ day: 1, time: '08:30', title: 'Tham quan thành Cổ Loa', description: null }], services: [], schoolName: 'Trường THCS Sao Mai', schoolMentions: [], teacherNames: [], travelDates: null, partnerNames: [], priceTablesFound: false, uncertainties: [],
    }],
  }
  beforeEach(() => {
    const checks = checkStudentPrograms(student, null, studentSources, [], { hiddenNames: [] })
    setJob({ productType: 'student_tour', programExtraction: null, programChecks: null, studentExtraction: student, studentChecks: { ...checks, checkedAt: '' }, sourceTexts: studentSources })
  })

  it('stops at the school name, then writes the corrected programme into its own table and column', async () => {
    expect((await importProgramAction(ID, 0)).ok).toBe(false)
    expect(h.created).toHaveLength(0)

    const programs = structuredClone(job().studentChecks!.rawItems)
    programs[0].content.summary = 'Học sinh thăm thành Cổ Loa.'
    expect((await saveProgramReviewAction(ID, { programs, acknowledged: [], hiddenNames: '' })).message).toContain('sẵn sàng')
    const saved = h.writes.at(-1)!.value
    h.job = { ...job(), options: saved.options, studentChecks: saved.checks } as unknown
    const result = await importProgramAction(ID, 0)
    expect(result).toMatchObject({ ok: true, tourIds: ['hs1'] })
    expect(result.message).not.toContain('giá')
    const items = h.writes.filter((w) => w.table === 'ai_import_items')
    expect(items[1].value).toMatchObject({ status: 'imported', target_student_program_id: 'hs1', verify_status: 'ok' })
    expect(items[1].value).not.toHaveProperty('target_program_id')
  })

  it('names the SQL to run when it is missing', async () => {
    h.sqlMissing = true
    expect((await importProgramAction(ID, 0)).message).toContain('SQL 0081')
  })
})
