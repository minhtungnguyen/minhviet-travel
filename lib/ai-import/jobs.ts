import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { prepareSource, type PreparedSource } from '@/lib/ai-import/extract'
import { AiImportError, aiImportBudgetUsd, costUsd, extractGroupTours, extractHotels, extractPrograms, extractStudentPrograms, type Usage } from '@/lib/ai-import/claude'
import { checkHotelExtraction, type HotelChecks } from '@/lib/ai-import/hotels/checks'
import type { AiHotelExtraction } from '@/lib/ai-import/hotels/ai-schema'
import { hotelRefs } from '@/lib/ai-import/hotels/refs'
import { checkPrograms, type ExistingProgramRef, type ProgramChecks, type ReviewedPrograms } from '@/lib/ai-import/custom-tours/checks'
import type { AiProgramExtraction } from '@/lib/ai-import/custom-tours/ai-schema'
import { checkStudentPrograms, type ExistingStudentRef, type ReviewedStudentPrograms, type StudentChecks } from '@/lib/ai-import/student-tours/checks'
import type { AiStudentExtraction } from '@/lib/ai-import/student-tours/ai-schema'
import { PROGRAMS_TABLE } from '@/lib/custom-tour/programs-store'
import { studentPrograms } from '@/lib/student-tours/programs-store'
import { fetchHotelPage } from '@/lib/ai-import/hotels/web-page'
import { checkExtraction, type ExistingTourRef } from '@/lib/ai-import/group-tours/checks'
import type { AiExtraction } from '@/lib/ai-import/group-tours/ai-schema'
import type { PickupCatalogueRef } from '@/lib/ai-import/group-tours/pickups'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { AI_JOB_COLUMNS, rowToJob, vietnamMonthStart, vietnamToday, type AiImportJob, type JobChecks, type JobOptions, type SourceFileRef } from '@/lib/ai-import/job-model'
import { cleanJson } from '@/lib/ai-import/text'
import { mostSimilar } from '@/lib/ai-import/similar'
import type { SourceText } from '@/lib/ai-import/group-tours/checks'
import { decodeJobError, encodeJobError, opensBreaker, usageLimitEndsAt, type ClassifiedAiError } from '@/lib/ai-import/errors'
import { aiImportAlertKind, buildAiImportAlertTelegram } from '@/lib/ai-import/ops-alert'
import { getOpsTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { logWorkerEvent } from '@/lib/ai-import/items'
import { AI_IMPORT_LEGACY_BUCKET, AI_IMPORT_PREFIX, downloadSource, moveLegacySources, signSource, uploadSource, type MoveReport, type StorageLike } from '@/lib/ai-import/source-storage'

/**
 * Server side of AI Import.
 *
 * The service-role client is used ONLY for what no signed-in person can do
 * through RLS, after the caller's permission was checked in code:
 *   - storing/reading the original files in the private bucket (uploaders
 *     do not hold media.asset.upload);
 *   - the background worker writing the AI result, tokens and cost (no
 *     user session exists after the upload request has returned);
 *   - summing this month's cost for the budget stop.
 * Reading jobs, reviewing, rejecting and importing go through the
 * session client, so RLS (policies/0029) and the guard trigger (migration
 * 0046) stay the real gate.
 */

export { AI_IMPORT_BUCKET } from '@/lib/ai-import/source-storage'
/** A job "processing" for longer than this was cut off (deploy/restart) and can be re-run. */
const STALE_MINUTES = 15
/** Ten files sent together wait for each other, so a waiting job gets longer. */
const QUEUE_STALE_MINUTES = 60

/** Files read at the same time on the VPS: ten uploads at once would fill its memory and Claude's rate limit. */
const MAX_PARALLEL_READS = 3
let reading = 0
const waiting: (() => void)[] = []
async function inTurn(work: () => Promise<void>) {
  if (reading >= MAX_PARALLEL_READS) await new Promise<void>((resolve) => waiting.push(resolve))
  else reading += 1
  try {
    await work()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else reading -= 1
  }
}

function admin() {
  return getAdminSupabaseClient() as unknown as SupabaseClient
}

const storage = () => admin().storage as unknown as StorageLike

export async function monthCostUsd(): Promise<number> {
  const { data, error } = await admin().from('ai_import_jobs').select('cost_usd').gte('created_at', vietnamMonthStart())
  if (error) return 0
  return (data ?? []).reduce((sum, r) => sum + Number((r as { cost_usd: number | string }).cost_usd || 0), 0)
}

export async function budgetState() {
  const spent = await monthCostUsd()
  const budget = aiImportBudgetUsd()
  return { spent, budget, left: Math.max(0, budget - spent), exhausted: spent >= budget }
}

export const JOB_LIST_LIMIT = 200

/** Session client: what this person may see (RLS). `ready: false` = migration 0046 not applied yet. */
export async function listJobs(client: SupabaseClient): Promise<{ ready: boolean; jobs: AiImportJob[] }> {
  const { data, error } = await client
    .from('ai_import_jobs')
    .select(AI_JOB_COLUMNS)
    .eq('website_id', cmsWebsiteId())
    .order('created_at', { ascending: false })
    .limit(JOB_LIST_LIMIT)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205' || /ai_import_jobs/.test(error.message)) return { ready: false, jobs: [] }
    throw new Error(error.message)
  }
  return { ready: true, jobs: ((data ?? []) as Record<string, unknown>[]).map(rowToJob).filter((j): j is AiImportJob => j !== null) }
}

export async function getJob(client: SupabaseClient, id: string): Promise<AiImportJob | null> {
  const { data, error } = await client.from('ai_import_jobs').select(AI_JOB_COLUMNS).eq('id', id).maybeSingle()
  if (error || !data) return null
  return rowToJob(data as Record<string, unknown>)
}

/** Marks jobs cut off by a restart (while reading, or while waiting for their turn) as failed so they can be run again. */
export async function failStaleJobs() {
  const before = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
  const cutOff = {
    status: 'failed',
    error: encodeJobError({ category: 'system', code: 'restart', message: 'Máy chủ khởi động lại khi AI đang đọc. Bấm "Chạy lại".' }),
    finished_at: new Date().toISOString(),
  }
  await admin().from('ai_import_jobs').update(cutOff).eq('status', 'processing').lt('started_at', before(STALE_MINUTES))
  await admin().from('ai_import_jobs').update(cutOff).eq('status', 'queued').lt('updated_at', before(QUEUE_STALE_MINUTES))
}

export type BreakerState = { open: boolean; error: ClassifiedAiError | null; since: string }

/**
 * "Cầu dao": after a configuration fault (key revoked, wrong model name, no
 * credit) every new job would fail the same way, so uploads stop until
 * either a job reaches Claude successfully again or a person with
 * ai_import.approve passes "Kiểm tra kết nối" (audit ai_import.connection_ok).
 * A reached Console spend limit also ends by itself at the time Claude gave.
 * Derived from existing rows, so it needs no new table.
 */
export async function breakerState(websiteId = cmsWebsiteId()): Promise<BreakerState> {
  const closed: BreakerState = { open: false, error: null, since: '' }
  const db = admin()
  const { data: fault, error } = await db
    .from('ai_import_jobs')
    .select('error, finished_at')
    .eq('website_id', websiteId)
    .eq('status', 'failed')
    .like('error', '[config:%')
    .not('error', 'like', '[config:budget_exhausted]%')
    .not('error', 'like', '[config:switched_off]%')
    .not('finished_at', 'is', null)
    .order('finished_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error || !fault) return closed
  const since = String((fault as { finished_at: string }).finished_at)
  const faultInfo = decodeJobError((fault as { error: string }).error)
  const endsAt = faultInfo?.code === 'usage_limit' ? usageLimitEndsAt(faultInfo.message) : null
  if (endsAt !== null && endsAt <= Date.now()) return closed
  const { data: success } = await db
    .from('ai_import_jobs')
    .select('id')
    .eq('website_id', websiteId)
    .in('status', ['ready', 'imported', 'rejected'])
    .gt('finished_at', since)
    .limit(1)
  if (success?.length) return closed
  const { data: checked } = await db.from('audit_logs').select('id').eq('action', 'ai_import.connection_ok').gt('created_at', since).limit(1)
  if (checked?.length) return closed
  return { open: true, error: faultInfo, since }
}

export type DuplicateHit = { jobId: string; status: string; createdAt: string; fileName: string }

/**
 * Earlier jobs that already hold one of these exact files (sha256 stored in
 * source_files since this change). Failed jobs do not count: nothing usable
 * came out of them, so uploading the same file again is the normal fix.
 */
export async function findDuplicateFiles(websiteId: string, files: { name: string; sha256: string }[]): Promise<DuplicateHit[]> {
  const db = admin()
  const hits: DuplicateHit[] = []
  for (const file of files) {
    const { data, error } = await db
      .from('ai_import_jobs')
      .select('id, status, created_at')
      .eq('website_id', websiteId)
      .neq('status', 'failed')
      // A JSON string on purpose: supabase-js writes an array as a Postgres array, which a jsonb column refuses.
      .contains('source_files', JSON.stringify([{ sha256: file.sha256 }]))
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) console.error('[ai-import] duplicate check failed', { code: error.code, message: error.message })
    if (data) {
      const row = data as { id: string; status: string; created_at: string }
      hits.push({ jobId: row.id, status: row.status, createdAt: row.created_at, fileName: file.name })
    }
  }
  return hits
}

/** The earlier tour ghép reading that says nearly the same as this text; reads only, never calls the AI. */
export async function findSimilarJob(websiteId: string, text: string): Promise<(DuplicateHit & { score: number }) | null> {
  const { data, error } = await admin()
    .from('ai_import_jobs')
    .select('id, status, created_at, source_files, source_texts')
    .eq('website_id', websiteId)
    .eq('product_type', 'group_tour')
    .in('status', ['ready', 'imported'])
    .order('created_at', { ascending: false })
    .limit(60)
  if (error) console.error('[ai-import] similar check failed', { code: error.code, message: error.message })
  const others = ((data ?? []) as { id: string; status: string; created_at: string; source_files: SourceFileRef[] | null; source_texts: SourceText[] | null }[])
    .map((row) => ({ row, text: (row.source_texts ?? []).map((t) => t.text).join('\n') }))
  const best = mostSimilar(text, others)
  return best && { jobId: best.item.row.id, status: best.item.row.status, createdAt: best.item.row.created_at, fileName: best.item.row.source_files?.[0]?.name ?? 'file trước', score: best.score }
}

export async function storeSourceFile(jobId: string, index: number, file: { name: string; mime: string; data: Buffer }, safeName: string) {
  const path = `ai-import/${jobId}/${String(index + 1).padStart(2, '0')}-${safeName}`
  try {
    await uploadSource(storage(), path, file.data, file.mime)
  } catch (cause) {
    throw new Error(`Không lưu được file "${file.name}": ${cause instanceof Error ? cause.message : 'lỗi kho file'}`)
  }
  return path
}

export async function signedSourceUrl(path: string) {
  return signSource(storage(), path, 10 * 60)
}

/**
 * Câu 14 (owner 15/12/2026): move the files of every earlier job from
 * media-private to supplier-private (copy, check, then delete the old one).
 * Caller checks the permission (SUPER_ADMIN / role.manage) first.
 */
/** true while the old bucket still holds AI Import files (shows the move card). */
export async function hasLegacySourceFiles(): Promise<boolean> {
  // Same scope as the move: folders of jobs that exist (a stray folder with no job never keeps the card up).
  const { data, error } = await admin().storage.from(AI_IMPORT_LEGACY_BUCKET).list(AI_IMPORT_PREFIX, { limit: 1000 })
  if (error || !data?.length) return false
  const { data: jobs } = await admin().from('ai_import_jobs').select('id').in('id', data.map((f) => f.name).slice(0, 200))
  return (jobs ?? []).length > 0
}

export async function moveLegacySourceFiles(): Promise<MoveReport> {
  return moveLegacySources(storage(), async () => {
    const { data, error } = await admin().from('ai_import_jobs').select('source_files')
    if (error) throw new Error(error.message)
    const paths = new Set<string>()
    for (const row of (data ?? []) as { source_files: unknown }[]) {
      for (const ref of Array.isArray(row.source_files) ? row.source_files : []) {
        const path = (ref as { path?: unknown }).path
        if (typeof path === 'string' && path.startsWith('ai-import/')) paths.add(path)
      }
    }
    return [...paths]
  })
}

export async function existingTourRefs(websiteId: string): Promise<ExistingTourRef[]> {
  const tours = await new GroupTourRepository(admin() as never).listAll(websiteId)
  return tours.map((t) => ({ id: t.id, code: t.code, slug: t.slug, market: t.market, name: t.name, status: t.status }))
}

/** Danh mục điểm đón, to tell the reviewer which names are new. null = not on this database, or unreadable (never blocks an import). */
export async function pickupCatalogueRef(websiteId: string): Promise<PickupCatalogueRef | null> {
  return new PickupRepository(admin() as never).catalogue(websiteId).catch(() => null)
}

export function runChecks(extraction: AiExtraction, sources: SourceText[], existing: ExistingTourRef[], options: JobOptions, job: { id: string; fileNames: string[]; pickupCatalogue?: PickupCatalogueRef | null }): JobChecks {
  const result = checkExtraction(extraction, sources, existing, {
    markup: options.markup,
    hiddenNames: options.hiddenNames,
    today: vietnamToday(),
    jobRef: `việc ${job.id.slice(0, 8)}`,
    fileNames: job.fileNames,
    pickupCatalogue: job.pickupCatalogue,
    source: options.source,
  })
  return { flags: result.flags, matches: result.matches, quoteCheck: result.quoteCheck, tours: result.file.tours, rawTours: result.rawTours, checkedAt: new Date().toISOString() }
}

/** Hotel checks (pure checks + the hotels / areas / suppliers they compare with). */
export async function runHotelChecks(
  extraction: AiHotelExtraction,
  sources: SourceText[],
  options: JobOptions,
  website: HotelChecks['website'] = null,
): Promise<HotelChecks> {
  const refs = await hotelRefs(cmsWebsiteId())
  const result = checkHotelExtraction(extraction, sources, refs, { today: vietnamToday(), hiddenNames: options.hiddenNames })
  const flags = website && !website.ok
    ? [{ level: 'yellow' as const, kind: 'check' as const, tour: null, field: 'Trang web chính thức', message: `Không đọc được ${website.url}: ${website.reason ?? 'lỗi'}. AI chỉ đọc các file.` }, ...result.flags]
    : result.flags
  return { ...result, flags, website, checkedAt: new Date().toISOString() }
}

/** Programme checks (pure checks + the programmes already in Admin). `reviewed` = the version edited by a person. */
export async function runProgramChecks(extraction: AiProgramExtraction, reviewed: ReviewedPrograms | null, sources: SourceText[], options: JobOptions): Promise<ProgramChecks> {
  // Only to warn about a look-alike: a missing table never stops the check.
  const { data } = await admin().from(PROGRAMS_TABLE).select('id, slug, title:draft->>title, route:draft->>route, days:draft->days').eq('website_id', cmsWebsiteId()).is('deleted_at', null)
  return { ...checkPrograms(extraction, reviewed, sources, (data ?? []) as unknown as ExistingProgramRef[], { hiddenNames: options.hiddenNames }), checkedAt: new Date().toISOString() }
}

/** The same for Tour học sinh, sinh viên. */
export async function runStudentProgramChecks(extraction: AiStudentExtraction, reviewed: ReviewedStudentPrograms | null, sources: SourceText[], options: JobOptions): Promise<StudentChecks> {
  const { data } = await admin().from(studentPrograms.table).select('id, slug, title:draft->>title, route:draft->>route, duration:draft->>duration').eq('website_id', cmsWebsiteId()).is('deleted_at', null)
  return { ...checkStudentPrograms(extraction, reviewed, sources, (data ?? []) as unknown as ExistingStudentRef[], { hiddenNames: options.hiddenNames }), checkedAt: new Date().toISOString() }
}

function usageColumns(usage?: Usage) {
  return usage
    ? { input_tokens: usage.inputTokens, output_tokens: usage.outputTokens, cache_read_tokens: usage.cacheReadTokens, cache_write_tokens: usage.cacheWriteTokens }
    : {}
}

/** What every kind of job writes once it has been read and checked. */
async function saveDraft(
  job: AiImportJob,
  result: { extraction: unknown; model: string; usage: Usage; costUsd: number; fallbackUsed: boolean },
  sourceTexts: SourceText[],
  checks: { flags: { level: string }[] },
  read: Record<string, number>,
  checked: Record<string, number>,
) {
  const { error } = await admin()
    .from('ai_import_jobs')
    .update({
      status: 'ready',
      extraction: cleanJson(result.extraction),
      reviewed_extraction: null,
      source_texts: cleanJson(sourceTexts),
      checks: cleanJson(checks),
      model: result.fallbackUsed ? `${result.model} (dự phòng)` : result.model,
      ...usageColumns(result.usage),
      cost_usd: Number((job.costUsd + result.costUsd).toFixed(4)),
      finished_at: new Date().toISOString(),
      error: null,
    })
    .eq('id', job.id)
  if (error) throw new AiImportError('system', 'db_write', `Không lưu được kết quả: ${error.message}`)
  const red = checks.flags.filter((f) => f.level === 'red').length
  const yellow = checks.flags.filter((f) => f.level === 'yellow').length
  await logWorkerEvent({ jobId: job.id, step: 'read', detail: { ...read, model: result.model }, costUsd: Number(result.costUsd.toFixed(4)) })
  await logWorkerEvent({ jobId: job.id, step: 'checks', outcome: red ? 'warning' : 'ok', detail: { ...checked, red, yellow } })
}

/**
 * The worker: reads the files, asks Claude, checks the answer, saves the draft.
 * Runs after the upload response (next/server `after`) or on "Chạy lại".
 * Claims the job first so two runs never process the same job.
 */
export function processJob(jobId: string): Promise<void> {
  return inTurn(() => readJob(jobId))
}

async function readJob(jobId: string): Promise<void> {
  const db = admin()
  // Jobs cut off by a restart are cleaned up here too, not only when someone opens the page.
  await failStaleJobs().catch(() => undefined)
  // Claim: only a 'queued' job moves to 'processing'.
  const { data: claimed } = await db
    .from('ai_import_jobs')
    .update({ status: 'processing', started_at: new Date().toISOString(), error: null })
    .eq('id', jobId)
    .eq('status', 'queued')
    .select(AI_JOB_COLUMNS)
    .maybeSingle()
  if (!claimed) return
  const job = rowToJob(claimed as Record<string, unknown>)
  if (!job) return
  await db.from('ai_import_jobs').update({ attempts: job.attempts + 1 }).eq('id', jobId)

  let spentUsage: Usage | undefined
  try {
    const budget = await budgetState()
    if (budget.exhausted) throw new AiImportError('config', 'budget_exhausted', `Đã dùng hết hạn mức AI tháng này (${budget.spent.toFixed(2)}/${budget.budget} USD). Tăng AI_IMPORT_MONTHLY_BUDGET_USD trên máy chủ nếu muốn dùng tiếp.`)
    const prepared: PreparedSource[] = []
    for (const ref of job.sourceFiles) {
      const data = await downloadSource(db.storage as unknown as StorageLike, ref.path)
      if (!data) throw new AiImportError('system', 'storage', `Không đọc được file "${ref.name}" đã lưu.`)
      try {
        prepared.push(await prepareSource({ name: ref.name, mime: ref.mime, data: Buffer.from(await data.arrayBuffer()) }))
      } catch (cause) {
        // Wrong type, Word file with only pictures, broken image: the file is the problem, not the system.
        throw new AiImportError('document', 'unreadable_file', cause instanceof Error ? cause.message : `Không đọc được file "${ref.name}".`)
      }
    }
    if (job.productType === 'hotel') {
      // Owner Q1 15/12/2026: the hotel's official page is read with the files (fetched here, never by the browser).
      const page = job.options.websiteUrl ? await fetchHotelPage(job.options.websiteUrl) : null
      if (!prepared.length && !(page && page.ok)) {
        throw new AiImportError('document', 'unreadable_file', page && !page.ok ? `Không đọc được trang ${page.url}: ${page.reason}` : 'Không có file hay trang web nào để đọc.')
      }
      const result = await extractHotels({ sources: prepared, today: vietnamToday(), staffNote: job.options.staffNote, website: page ? { url: page.url, text: page.ok ? page.text : null } : null })
      spentUsage = result.usage
      const sourceTexts: SourceText[] = prepared.map((p) => ({ name: p.name, kind: p.kind, text: p.text }))
      if (page?.ok) sourceTexts.push({ name: `Trang web: ${page.url}`, kind: 'text', text: page.text })
      const checks = await runHotelChecks(result.extraction, sourceTexts, job.options, page ? { url: page.url, ok: page.ok, reason: page.ok ? undefined : page.reason } : null)
      await saveDraft(job, result, sourceTexts, checks, { files: prepared.length, hotels: result.extraction.hotels.length }, { hotels: checks.rawItems.length })
      return
    }
    if (job.productType === 'custom_tour') {
      const result = await extractPrograms({ sources: prepared, staffNote: job.options.staffNote })
      spentUsage = result.usage
      const sourceTexts: SourceText[] = prepared.map((p) => ({ name: p.name, kind: p.kind, text: p.text }))
      const checks = await runProgramChecks(result.extraction, null, sourceTexts, job.options)
      await saveDraft(job, result, sourceTexts, checks, { files: prepared.length, programs: result.extraction.programs.length }, { programs: checks.rawItems.length })
      return
    }
    if (job.productType === 'student_tour') {
      const result = await extractStudentPrograms({ sources: prepared, staffNote: job.options.staffNote })
      spentUsage = result.usage
      const sourceTexts: SourceText[] = prepared.map((p) => ({ name: p.name, kind: p.kind, text: p.text }))
      const checks = await runStudentProgramChecks(result.extraction, null, sourceTexts, job.options)
      await saveDraft(job, result, sourceTexts, checks, { files: prepared.length, programs: result.extraction.programs.length }, { programs: checks.rawItems.length })
      return
    }
    const result = await extractGroupTours({ sources: prepared, today: vietnamToday(), marketHint: job.options.marketHint, staffNote: job.options.staffNote })
    spentUsage = result.usage
    const sourceTexts: SourceText[] = prepared.map((p) => ({ name: p.name, kind: p.kind, text: p.text }))
    const existing = await existingTourRefs(cmsWebsiteId())
    const checks = runChecks(result.extraction, sourceTexts, existing, job.options, { id: job.id, fileNames: job.sourceFiles.map((f) => f.name), pickupCatalogue: await pickupCatalogueRef(cmsWebsiteId()) })
    await saveDraft(job, result, sourceTexts, checks, { files: prepared.length, tours: result.extraction.tours.length }, { tours: checks.rawTours.length })
  } catch (error) {
    const classified: ClassifiedAiError =
      error instanceof AiImportError ? error.classified : { category: 'system', code: 'unknown', message: error instanceof Error ? error.message : 'Lỗi không xác định' }
    const usage = error instanceof AiImportError ? (error.usage ?? spentUsage) : spentUsage
    // Read the breaker BEFORE this failure is written, so only the first trip rings.
    const breakerWasOpen = opensBreaker(classified) ? (await breakerState().catch(() => ({ open: false }))).open : false
    await db
      .from('ai_import_jobs')
      .update({
        status: 'failed',
        error: encodeJobError(classified),
        finished_at: new Date().toISOString(),
        ...usageColumns(usage),
        ...(usage ? { cost_usd: Number((job.costUsd + costUsd(job.model || 'claude-sonnet-5-5', usage)).toFixed(4)) } : {}),
      })
      .eq('id', jobId)
    await logWorkerEvent({
      jobId,
      step: 'read',
      outcome: 'failed',
      detail: { error: `${classified.category}/${classified.code}` },
      ...(usage ? { costUsd: Number(costUsd(job.model || 'claude-sonnet-5-5', usage).toFixed(4)) } : {}),
    })
    await notifyOps(classified, breakerWasOpen, job)
  }
}

/** Best effort: a Telegram outage must never change the job's outcome. */
async function notifyOps(error: ClassifiedAiError, breakerWasOpen: boolean, job: AiImportJob) {
  const kind = aiImportAlertKind(error, breakerWasOpen)
  const telegram = kind ? getOpsTelegramConfig() : null
  if (!kind || !telegram) return
  const base = process.env.APP_URL || 'https://minhviettravel.com'
  await sendTelegramMessage(telegram, buildAiImportAlertTelegram(kind, error, { id: job.id, fileNames: job.sourceFiles.map((f) => f.name) }, base)).catch((e) =>
    console.error('[ai-import] ops telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
  )
}
