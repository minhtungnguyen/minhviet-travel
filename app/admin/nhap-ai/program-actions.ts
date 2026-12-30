'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import type { AiImportActionResult } from '@/app/admin/nhap-ai/actions'
import { reviewedProgramsSchema, type ProgramFlag, type ReviewedPrograms } from '@/lib/ai-import/custom-tours/checks'
import { programGate } from '@/lib/ai-import/custom-tours/decide'
import { countFlags } from '@/lib/ai-import/group-tours/checks'
import type { AiImportItem } from '@/lib/ai-import/item-model'
import { listItems, logEvent } from '@/lib/ai-import/items'
import { flagKey, type AiImportJob, type JobOptions } from '@/lib/ai-import/job-model'
import { getJob, runProgramChecks, runStudentProgramChecks } from '@/lib/ai-import/jobs'
import { isProgramProduct, PROGRAM_KINDS, programChecksOf, programTarget, type ProgramProduct } from '@/lib/ai-import/program-kinds'
import { reviewedStudentProgramsSchema, type ReviewedStudentPrograms } from '@/lib/ai-import/student-tours/checks'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { stableStringify } from '@/lib/cms/page-draft'
import { createProgramDraft, LOAD_BUILT_INS_FIRST, PROGRAMS_TABLE } from '@/lib/custom-tour/programs-store'
import { programContentSchema, type ProgramContent } from '@/lib/custom-tour/sample-programs-content'
import { LOAD_STUDENT_PROGRAMS_FIRST, studentPrograms } from '@/lib/student-tours/programs-store'
import { studentProgramContentSchema, type StudentProgramContent } from '@/lib/student-tours/student-tours-content'
import { AI_IMPORT_PIPELINE } from '@/lib/pipelines/definitions'
import { checkReason, findAction } from '@/lib/pipelines/evaluate'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'

/**
 * Tour thiết kế riêng (owner 29/12/2026) and Tour học sinh (owner 30/12/2026):
 * the reviewer corrects the AI's draft in the normal form, then each programme
 * becomes a hidden draft in its own Admin list, where a person adds photos and
 * presses "Đăng". Nothing is published here. RLS and the trigger of migrations
 * 0079 and 0081 check the same rules again.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TAKEN = 'Chương trình này vừa được người khác xử lý. Tải lại trang.'

type Actor = Awaited<ReturnType<typeof resolveActor>>
type Content = { title: string }
type Draft = { content: Content; clientName: string }
/** What both kinds of checks share. */
type Checks = { flags: ProgramFlag[]; rawItems: Draft[] }
type Context = { actor: Actor; client: SupabaseClient; job: AiImportJob; items: AiImportItem[]; checks: Checks; product: ProgramProduct }

/** The parts of a kind that need the server; the words are in lib/ai-import/program-kinds.ts. */
const SERVER_KINDS: Record<ProgramProduct, {
  table: string
  loadFirst: string
  reviewed: z.ZodType<{ programs: Draft[] }>
  content: z.ZodType<Content>
  run: (job: AiImportJob, programs: Draft[], options: JobOptions) => Promise<Checks>
  create: (client: SupabaseClient, draft: Draft) => Promise<{ id: string; slug: string } | null>
}> = {
  custom_tour: {
    table: PROGRAMS_TABLE,
    loadFirst: LOAD_BUILT_INS_FIRST,
    reviewed: reviewedProgramsSchema,
    content: programContentSchema,
    run: (job, programs, options) => runProgramChecks(job.programExtraction!, { programs } as ReviewedPrograms, job.sourceTexts, options),
    create: (client, draft) => createProgramDraft(client, cmsWebsiteId(), draft as { content: ProgramContent; clientName: string }),
  },
  student_tour: {
    table: studentPrograms.table,
    loadFirst: LOAD_STUDENT_PROGRAMS_FIRST,
    reviewed: reviewedStudentProgramsSchema,
    content: studentProgramContentSchema,
    run: (job, programs, options) => runStudentProgramChecks(job.studentExtraction!, { programs } as ReviewedStudentPrograms, job.sourceTexts, options),
    create: (client, draft) => studentPrograms.createDraft(client, cmsWebsiteId(), draft as { content: StudentProgramContent; clientName: string }),
  },
}
const notReady = (product: ProgramProduct) => `Cần chạy ${PROGRAM_KINDS[product].sql} (nhập AI cho ${PROGRAM_KINDS[product].adminName}) trên máy chủ trước khi nhập. Báo người quản trị.`

const fail = (message: string): AiImportActionResult => ({ ok: false, message })
const wordsOf = (error: unknown) => (error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : '') || 'Có lỗi xảy ra.'

/** Permission, the job, its decisions; then the work. Every error comes back as words. */
async function withJob(id: string, work: (context: Context) => Promise<AiImportActionResult>): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return fail('Mã việc không hợp lệ.')
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return fail('Chỉ người được giao quyền duyệt mới làm được việc này.')
    const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
    const job = await getJob(client, id)
    if (!job || !isProgramProduct(job.productType)) return fail('Không tìm thấy việc nhập chương trình.')
    const checks = programChecksOf(job)
    if (!checks || !(job.programExtraction || job.studentExtraction)) return fail('Chưa có bản nháp.')
    if (job.status !== 'ready') return fail('Việc này không còn chờ duyệt.')
    const { ready, items } = await listItems(client, id)
    if (!ready) return fail(notReady(job.productType))
    return await work({ actor, client, job, items, checks, product: job.productType })
  } catch (error) {
    return fail(wordsOf(error))
  } finally {
    revalidatePath('/admin/nhap-ai')
    revalidatePath(`/admin/nhap-ai/${id}`)
  }
}

const audit = (actor: Actor, action: string, id: string, reason: string) =>
  recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'ai_import_job',
    entityId: id,
    requestId: newRequestId(),
    source: 'admin-ui',
    reason: reason.slice(0, 500),
  })

const isDecided = (item: AiImportItem | undefined) => item?.status === 'importing' || item?.status === 'imported'

/** Programmes already imported keep the exact text they were approved with (the database refuses a change). */
async function recheck({ job, items, checks, product }: Pick<Context, 'job' | 'items' | 'checks' | 'product'>, reviewed: Draft[], options: JobOptions): Promise<Checks> {
  const keep = <T,>(list: T[]) => list.map((entry, index) => (isDecided(items.find((i) => i.index === index)) ? checks.rawItems[index] : entry))
  const fresh = await SERVER_KINDS[product].run(job, keep(reviewed).map((p) => ({ content: (p as Draft).content, clientName: (p as Draft).clientName })), options)
  return { ...fresh, rawItems: keep(fresh.rawItems) as Draft[] }
}

/** "Lưu & tính lại": the corrected programmes, ticks and hidden names. No AI call, no cost. */
export async function saveProgramReviewAction(id: string, input: { programs: unknown; acknowledged: string[]; hiddenNames: string }): Promise<AiImportActionResult> {
  return withJob(id, async (context) => {
    const { client, job, checks: old, product } = context
    const parsed = SERVER_KINDS[product].reviewed.safeParse({ programs: input.programs })
    if (!parsed.success) return fail('Có ô chưa đúng khuôn. Tải lại trang rồi thử lại.')
    if (parsed.data.programs.length !== old.rawItems.length) return fail('Số chương trình đã thay đổi. Tải lại trang.')
    const options: JobOptions = {
      ...job.options,
      hiddenNames: String(input.hiddenNames).split(/[\n,;]/).map((s) => s.trim().slice(0, 120)).filter(Boolean).slice(0, 30),
    }
    const checks = await recheck(context, parsed.data.programs, options)
    const current = new Set(checks.flags.map(flagKey))
    options.acknowledged = input.acknowledged.map(String).filter((key) => current.has(key)).slice(0, 500)
    const { error } = await client.from('ai_import_jobs').update({ options, checks }).eq('id', id)
    if (error) return fail(error.message)
    const c = countFlags(checks.flags)
    await logEvent(client, { jobId: id, step: 'review', outcome: c.red ? 'warning' : 'ok', detail: { programs: checks.rawItems.length, red: c.red, yellow: c.yellow } })
    const open = checks.rawItems.map((_, i) => programGate(checks.flags, i, options.acknowledged)).filter((g) => !g.ok)
    return { ok: true, message: open.length ? `Đã lưu. ${open[0].reason}` : 'Đã lưu. Bản nháp đã sẵn sàng để nhập.' }
  })
}

async function closeIfDone(client: SupabaseClient, product: ProgramProduct, id: string, count: number) {
  const { items } = await listItems(client, id)
  if (items.filter((i) => i.status === 'imported' || i.status === 'rejected').length < count) return
  const imported = items.flatMap((i) => (i.status === 'imported' ? [programTarget(product, i) ?? ''] : [])).filter(Boolean)
  const { error } = await client
    .from('ai_import_jobs')
    .update(imported.length ? { status: 'imported', imported_tour_ids: imported } : { status: 'rejected', review_note: 'Từ chối từng chương trình' })
    .eq('id', id)
  if (!error) await logEvent(client, { jobId: id, step: 'close', detail: { programs: imported.length } })
}

/** "Nhập thành bản nháp" for ONE programme: fresh checks, lock, write, read back. */
export async function importProgramAction(id: string, index: number): Promise<AiImportActionResult> {
  return withJob(id, async (context) => {
    const { actor, client, job, items, product } = context
    const words = PROGRAM_KINDS[product]
    const kind = SERVER_KINDS[product]
    if (!hasPermission(actor, 'cms.page.update')) return fail('Bạn cần thêm quyền sửa chương trình tour (cms.page.update).')
    if (job.createdBy === actor.userId && !hasPermission(actor, 'ai_import.self_approve')) return fail('Bạn đã tải file này lên nên không tự nhập được. Nhờ người duyệt khác.')
    const probe = await client.from('ai_import_items').select(words.targetColumn).limit(1)
    if (probe.error) return fail(notReady(product))

    const previous = items.find((i) => i.index === index)
    if (previous?.status === 'imported') return fail('Chương trình này đã được nhập.')
    if (previous?.status === 'importing') {
      if (Date.parse(previous.updatedAt) > Date.now() - 10 * 60_000) return fail('Đang có người nhập chương trình này.')
      await client.from('ai_import_items').update({ status: 'failed', error: 'Lần nhập trước bị ngắt giữa chừng' }).eq('id', previous.id).eq('status', 'importing')
    }
    const checks = await recheck({ ...context, items: items.filter((i) => i.index !== index) }, context.checks.rawItems, job.options)
    const raw = checks.rawItems[index]
    if (!raw) return fail('Không có chương trình này trong bản nháp.')
    const gate = programGate(checks.flags, index, job.options.acknowledged)
    if (!gate.ok) return fail(`${gate.reason} Sửa xong nhớ bấm "Lưu & tính lại".`)
    const content = kind.content.parse(raw.content)

    const lock = { status: 'importing', tour_name: content.title.slice(0, 300), write_mode: 'create_draft', [words.targetColumn]: null, publish_requested: false, accepted_incomplete: false, missing_items: [], note: null }
    const { data: locked, error: lockError } = previous
      ? await client.from('ai_import_items').update(lock).eq('id', previous.id).neq('status', 'importing').select('id').maybeSingle()
      : await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: index, ...lock }).select('id').single()
    if (lockError) return fail(lockError.code === '23505' ? TAKEN : lockError.message)
    if (!locked) return fail(TAKEN)
    const itemId = (locked as { id: string }).id

    try {
      const created = await kind.create(client, { content, clientName: raw.clientName })
      if (!created) throw new Error(kind.loadFirst)
      const { data: saved } = await client.from(kind.table).select('draft').eq('id', created.id).maybeSingle()
      const back = kind.content.safeParse(saved?.draft)
      const same = back.success && stableStringify(back.data) === stableStringify(content)
      const verification = { ok: same, checked: Object.keys(content).length, mismatches: same ? [] : [{ field: 'Nội dung', expected: 'bản đã duyệt', got: 'khác bản đã duyệt' }] }
      const { error } = await client.from('ai_import_items').update({ status: 'imported', [words.targetColumn]: created.id, verify_status: same ? 'ok' : 'mismatch', verification }).eq('id', itemId)
      if (error) throw new Error(`Đã tạo chương trình "${created.slug}" nhưng không ghi được kết quả: ${error.message}`)
      await logEvent(client, { jobId: id, itemIndex: index, step: 'import', detail: { mode: 'tạo chương trình nháp mới' } })
      await logEvent(client, { jobId: id, itemIndex: index, step: 'verify', outcome: same ? 'ok' : 'warning', detail: { mismatches: verification.mismatches.length } })
      await audit(actor, 'ai_import.program_imported', id, `Chương trình ${index + 1} "${content.title}" → ${created.id}`)
      await closeIfDone(client, product, id, checks.rawItems.length)
      revalidatePath(words.adminPath, 'layout')
      return {
        ok: true,
        message: `Đã tạo bản nháp "${content.title}". ${same ? '' : 'Kiểm tra sau nhập thấy nội dung lệch, mở ra đọc lại giúp. '}Mở chương trình, ${words.next}.`,
        tourIds: [created.id],
      }
    } catch (error) {
      const reason = wordsOf(error).slice(0, 1500)
      await client.from('ai_import_items').update({ status: 'failed', error: reason }).eq('id', itemId).eq('status', 'importing')
      await logEvent(client, { jobId: id, itemIndex: index, step: 'import', outcome: 'failed', detail: { error: reason } })
      return fail(`Không nhập được: ${reason}`)
    }
  })
}

/** "Từ chối" one programme, or every one still open (index = null). A file with no programme closes at once. */
export async function rejectProgramAction(id: string, index: number | null, note: string): Promise<AiImportActionResult> {
  return withJob(id, async ({ actor, client, items, checks, product }) => {
    const reason = checkReason(findAction(AI_IMPORT_PIPELINE, 'reject')!, note)
    if (!reason.ok) return fail(reason.message)
    const targets = checks.rawItems.map((_, i) => i).filter((i) => index === null || i === index)
    if (index !== null && !targets.length) return fail('Không có chương trình này trong bản nháp.')
    let done = 0
    for (const i of targets) {
      const previous = items.find((it) => it.index === i)
      if (previous && previous.status !== 'failed') continue
      const { error } = previous
        ? await client.from('ai_import_items').update({ status: 'rejected', note: reason.reason }).eq('id', previous.id).eq('status', 'failed')
        : await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: i, status: 'rejected', note: reason.reason, tour_name: checks.rawItems[i].content.title.slice(0, 300) })
      if (error) return fail(error.code === '23505' ? TAKEN : error.message)
      done += 1
    }
    await logEvent(client, { jobId: id, itemIndex: index, step: 'reject', detail: { programs: done, reason: reason.reason } })
    await audit(actor, 'ai_import.program_rejected', id, `${index === null ? 'Các chương trình còn lại' : `Chương trình ${index + 1}`}: ${reason.reason}`)
    if (checks.rawItems.length === 0) await client.from('ai_import_jobs').update({ status: 'rejected', review_note: reason.reason }).eq('id', id)
    else await closeIfDone(client, product, id, checks.rawItems.length)
    return { ok: true, message: index === null ? 'Đã từ chối.' : `Đã từ chối chương trình ${index + 1}.` }
  })
}
