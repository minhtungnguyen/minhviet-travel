'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ShowroomService } from '@/modules/showroom/application/showroom.service'
import { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'
import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { emptyHotelSpec } from '@/lib/showroom/hotel-spec'
import { countFlags, isTickable } from '@/lib/ai-import/group-tours/checks'
import { getJob, runHotelChecks } from '@/lib/ai-import/jobs'
import { flagKey, type AiImportJob, type JobOptions } from '@/lib/ai-import/job-model'
import { listItems, logEvent } from '@/lib/ai-import/items'
import type { AiImportItem } from '@/lib/ai-import/item-model'
import { aiHotelExtractionSchema } from '@/lib/ai-import/hotels/ai-schema'
import type { HotelChecks, HotelDraft } from '@/lib/ai-import/hotels/checks'
import { hotelGate, type HotelDecision } from '@/lib/ai-import/hotels/decide'
import { HOTEL_FIELDS, applyFields, hotelLikeOf, verifyHotelFields, type HotelLike } from '@/lib/ai-import/hotels/fields'
import { buildVerifyMismatchTelegram } from '@/lib/ai-import/ops-alert'
import { getOpsTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { AI_IMPORT_PIPELINE } from '@/lib/pipelines/definitions'
import { checkReason, findAction } from '@/lib/pipelines/evaluate'
import type { AiImportActionResult } from '@/app/admin/nhap-ai/actions'

/**
 * Khách sạn & Resort (bước 3, owner "đồng ý cả 4" 15/12/2026): decide hotel by hotel.
 * Same gate as tours (RLS policies/0033 + trigger of migration 0055 check again):
 *   - only approvers (ai_import.approve) write; the uploader cannot import his own file;
 *   - a new hotel is always a DRAFT; an existing hotel gets only the boxes chosen
 *     (empty ones by default; different ones only when ticked);
 *   - photos and "Đăng" stay in Admin → Khách sạn, never here.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NOT_READY = 'Cần chạy SQL 0055 (nhập AI cho khách sạn) trên máy chủ trước khi nhập. Báo người quản trị.'

async function session() {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

function failure(error: unknown): AiImportActionResult {
  const text = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : ''
  return { ok: false, message: text || 'Có lỗi xảy ra.' }
}

async function audit(actor: Awaited<ReturnType<typeof resolveActor>>, action: string, entityId: string, reason?: string) {
  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'ai_import_job',
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
    reason,
  })
}

function refresh(id: string) {
  revalidatePath('/admin/nhap-ai')
  revalidatePath(`/admin/nhap-ai/${id}`)
}

const vnStamp = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')

/** Items already decided keep the exact entry they were decided on (the DB refuses a change). */
function keepDecided(fresh: HotelChecks, old: HotelChecks | null, items: AiImportItem[]): HotelChecks {
  if (!old) return fresh
  const rawItems = fresh.rawItems.map((entry, index) => {
    const decided = items.find((i) => i.index === index && (i.status === 'importing' || i.status === 'imported'))
    return decided && old.rawItems[index] ? old.rawItems[index] : entry
  })
  return { ...fresh, rawItems }
}

async function hotelContext(id: string) {
  const client = await session()
  const job = await getJob(client, id)
  if (!job || job.productType !== 'hotel') return { ok: false as const, message: 'Không tìm thấy việc nhập khách sạn.' }
  const extraction = job.hotelReviewed ?? job.hotelExtraction
  if (!extraction) return { ok: false as const, message: 'Chưa có bản nháp.' }
  if (job.status !== 'ready') return { ok: false as const, message: 'Việc này không còn chờ duyệt.' }
  const { ready, items } = await listItems(client, id)
  if (!ready) return { ok: false as const, message: NOT_READY }
  return { ok: true as const, client, job, items, extraction }
}

/** "Lưu & tính lại" for hotels: ticks, hidden names and the corrected JSON (no AI call). */
export async function saveHotelReviewAction(id: string, input: { acknowledged: string[]; hiddenNames: string; extractionJson?: string }): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã việc không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người duyệt mới sửa được bản nháp.' }
    const client = await session()
    const job = await getJob(client, id)
    if (!job || job.productType !== 'hotel' || !job.hotelExtraction) return { ok: false, message: 'Chưa có bản nháp để sửa.' }
    if (job.status !== 'ready') return { ok: false, message: 'Việc này không còn chờ duyệt.' }
    let reviewed = job.hotelReviewed
    if (input.extractionJson && input.extractionJson.trim()) {
      let data: unknown
      try {
        data = JSON.parse(input.extractionJson)
      } catch (error) {
        return { ok: false, message: `JSON chưa đúng: ${error instanceof Error ? error.message : ''}` }
      }
      const parsed = aiHotelExtractionSchema.safeParse(data)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        return { ok: false, message: `Bản sửa chưa đúng khuôn ở "${issue?.path.join('.')}": ${issue?.message}` }
      }
      if (parsed.data.hotels.length !== (job.hotelExtraction.hotels.length)) {
        return { ok: false, message: `Bản sửa phải giữ đủ ${job.hotelExtraction.hotels.length} khách sạn theo đúng thứ tự.` }
      }
      reviewed = parsed.data
    }
    const options: JobOptions = {
      ...job.options,
      hiddenNames: input.hiddenNames.split(/[\n,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 30),
      acknowledged: input.acknowledged.slice(0, 500),
    }
    const { items } = await listItems(client, id)
    const fresh = await runHotelChecks(reviewed ?? job.hotelExtraction, job.sourceTexts, options, job.hotelChecks?.website ?? null)
    const checks = keepDecided(fresh, job.hotelChecks, items)
    const stillThere = new Set(checks.flags.map(flagKey))
    options.acknowledged = options.acknowledged.filter((k) => stillThere.has(k))
    const { error } = await client.from('ai_import_jobs').update({ options, reviewed_extraction: reviewed, checks }).eq('id', id)
    if (error) return failure(error)
    const c = countFlags(checks.flags)
    await logEvent(client, { jobId: id, step: 'review', outcome: c.red ? 'warning' : 'ok', detail: { hotels: checks.rawItems.length, red: c.red, yellow: c.yellow } })
    refresh(id)
    const ticked = new Set(options.acknowledged)
    const open = checks.flags.filter((f) => isTickable(f) && !ticked.has(flagKey(f))).length
    return { ok: true, message: `Đã lưu và tính lại: ${c.red} cờ đỏ, ${c.yellow} cờ vàng${open ? ` (còn ${open} cờ chưa đánh dấu)` : ''}.` }
  } catch (error) {
    return failure(error)
  }
}

export type SupplierChoice =
  | { kind: 'none' }
  | { kind: 'existing'; id: string }
  | { kind: 'new'; code: string; fullName: string; shortName: string; taxCode?: string; relation?: 'DIRECT' | 'AGENT' }

async function closeHotelJobIfDone(client: SupabaseClient, job: AiImportJob, count: number) {
  const { items } = await listItems(client, job.id)
  if (items.some((i) => i.status === 'importing' || i.status === 'failed')) return
  if (items.filter((i) => i.status === 'imported' || i.status === 'rejected').length < count) return
  const imported = items.filter((i) => i.status === 'imported' && i.targetShowroomItemId).map((i) => i.targetShowroomItemId as string)
  const { error } = imported.length
    ? await client.from('ai_import_jobs').update({ status: 'imported', imported_tour_ids: imported }).eq('id', job.id)
    : await client.from('ai_import_jobs').update({ status: 'rejected', review_note: 'Từ chối từng khách sạn' }).eq('id', job.id)
  if (!error) await logEvent(client, { jobId: job.id, step: 'close', detail: { hotels: imported.length } })
}

const blankHotel = (): HotelLike => ({ summary: '', location: {}, amenities: [], sources: [], spec: emptyHotelSpec() })

function uniqueSlug(base: string, taken: string[]) {
  const used = new Set(taken)
  if (!used.has(base)) return base
  for (let i = 2; i < 100; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`
  return `${base}-${Date.now() % 10000}`
}

/** Internal note on the hotel: where the data came from and what still needs a person. */
function importNote(job: AiImportJob, draft: HotelDraft, keys: string[], meta: { contractParty: { name: string } | null; validTo: string | null }) {
  const ai = HOTEL_FIELDS.filter((f) => f.aiWritten && keys.includes(f.key)).map((f) => f.label)
  return [
    `Nhập bằng AI ${vnStamp()} (việc ${job.id.slice(0, 8)}; file: ${job.sourceFiles.map((f) => f.name).join(', ') || 'không'}${job.options.websiteUrl ? `; web: ${job.options.websiteUrl}` : ''}).`,
    ai.length ? `AI viết, cần duyệt: ${ai.join(', ')}.` : '',
    meta.contractParty ? `Bên ký trong file: ${meta.contractParty.name}.` : '',
    meta.validTo ? `File giá có hạn đến ${meta.validTo.split('-').reverse().join('/')}.` : '',
    `Còn phải làm: chọn 6–20 ảnh, xem lại toàn bộ trước khi đăng (${draft.name}).`,
  ]
    .filter(Boolean)
    .join(' ')
}

async function alertMismatch(input: Parameters<typeof buildVerifyMismatchTelegram>[0]) {
  const telegram = getOpsTelegramConfig()
  if (!telegram) return
  await sendTelegramMessage(telegram, buildVerifyMismatchTelegram(input, process.env.APP_URL || 'https://minhviettravel.com')).catch((e) =>
    console.error('[ai-import] hotel verify telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
  )
}

/**
 * "Nhập thành khách sạn nháp" / "Điền vào khách sạn có sẵn" for ONE hotel.
 * 1. permissions + self-approve; 2. fresh checks + gate (never the page's copy);
 * 3. supplier (existing, or a new one when the person may add suppliers);
 * 4. lock (one ai_import_items row per hotel); 5. write through the normal
 * hotel service (money check, supplier code, publish rules); 6. read back and compare.
 */
export async function importHotelAction(id: string, index: number, decision: HotelDecision & { supplier: SupplierChoice }): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id) || !Number.isInteger(index) || index < 0 || index >= 200) return { ok: false, message: 'Khách sạn không hợp lệ.' }
    if (decision.targetId && !UUID.test(decision.targetId)) return { ok: false, message: 'Khách sạn không hợp lệ.' }
    if (decision.areaId && !UUID.test(decision.areaId)) return { ok: false, message: 'Vùng không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người được giao quyền duyệt mới nhập được.' }
    if (!hasPermission(actor, 'showroom.manage')) return { ok: false, message: 'Bạn cần thêm quyền quản lý khách sạn (showroom.manage).' }
    const loaded = await hotelContext(id)
    if (!loaded.ok) return loaded
    const { client, job, items, extraction } = loaded
    if (job.createdBy === actor.userId && !hasPermission(actor, 'ai_import.self_approve')) {
      return { ok: false, message: 'Bạn đã tải file này lên nên không tự nhập được. Nhờ người duyệt khác.' }
    }
    // The hotel column must exist (migration 0055) before a decision is written.
    const probe = await client.from('ai_import_items').select('target_showroom_item_id').limit(1)
    if (probe.error) return { ok: false, message: NOT_READY }

    let previous = items.find((i) => i.index === index)
    if (previous?.status === 'importing' && Date.parse(previous.updatedAt) < Date.now() - 10 * 60_000) {
      const { data } = await client.from('ai_import_items').update({ status: 'failed', error: 'Lần nhập trước bị ngắt giữa chừng' }).eq('id', previous.id).eq('status', 'importing').select('id').maybeSingle()
      if (data) previous = { ...previous, status: 'failed' }
    }
    if (previous && (previous.status === 'importing' || previous.status === 'imported')) return { ok: false, message: 'Khách sạn này đã được nhập hoặc đang có người nhập.' }

    const checks = keepDecided(await runHotelChecks(extraction, job.sourceTexts, job.options, job.hotelChecks?.website ?? null), job.hotelChecks, items)
    const raw = checks.rawItems[index] ?? null
    const keys = [...new Set(decision.keys.filter((k) => HOTEL_FIELDS.some((f) => f.key === k)))]
    const gate = hotelGate({ index, flags: checks.flags, acknowledged: job.options.acknowledged, item: raw, decision: { ...decision, keys } })
    if (!gate.ok || !raw) return { ok: false, message: gate.reason || 'Không có khách sạn này.' }
    const draft = raw.draft

    const { service } = await loadService(client)
    let target: (ShowroomItem & { websiteId: string }) | null = null
    if (decision.mode === 'fill_existing') {
      target = await service.getForAdmin(actor, decision.targetId!)
      if (target.kind !== 'HOTEL' || target.websiteId !== cmsWebsiteId()) return { ok: false, message: 'Chỉ điền được vào khách sạn của website này.' }
      if (target.status === 'PUBLISHED' && !hasPermission(actor, 'showroom.publish')) {
        return { ok: false, message: 'Khách sạn đang hiển thị: cần quyền sửa mục đang hiển thị (showroom.publish).' }
      }
    }

    // Supplier (owner Q3): matched from the contract, confirmed by the person; a new one only with supplier.manage.
    let supplierId: string | undefined
    if (decision.supplier.kind === 'existing') {
      if (!UUID.test(decision.supplier.id)) return { ok: false, message: 'Nhà cung cấp không hợp lệ.' }
      if (!SupplierService.canPick(actor)) return { ok: false, message: 'Bạn chưa có quyền chọn nhà cung cấp (supplier.read).' }
      supplierId = decision.supplier.id
    } else if (decision.supplier.kind === 'new') {
      if (!hasPermission(actor, 'supplier.manage')) return { ok: false, message: 'Chỉ người có quyền quản lý nhà cung cấp mới tạo nhà cung cấp mới. Bỏ chọn hoặc nhờ người có quyền.' }
      try {
        supplierId = await new SupplierService(new SupplierRepository(client), recordAuditLog).save(
          actor,
          cmsWebsiteId(),
          null,
          {
            code: decision.supplier.code,
            fullName: decision.supplier.fullName,
            shortName: decision.supplier.shortName,
            taxCode: decision.supplier.taxCode,
            serviceTypes: ['HOTEL'],
            relation: decision.supplier.relation,
            status: 'ACTIVE',
            note: `Tạo từ Nhập bằng AI (việc ${id.slice(0, 8)}), bên ký trong file: ${raw.meta.contractParty?.name ?? ''}`.slice(0, 4000),
          },
          newRequestId(),
        )
        await audit(actor, 'ai_import.supplier_created', id, `${decision.supplier.code} · ${decision.supplier.fullName}`.slice(0, 500))
      } catch (error) {
        return { ok: false, message: `Chưa tạo được nhà cung cấp: ${error instanceof Error ? error.message : 'lỗi'}` }
      }
    }
    // An existing hotel keeps its main supplier (its internal code is built from it).
    if (target?.supplierId) supplierId = target.supplierId

    // Lock this hotel.
    const lock = {
      status: 'importing',
      tour_name: draft.name.slice(0, 300),
      write_mode: decision.mode,
      target_showroom_item_id: decision.mode === 'fill_existing' ? target!.id : null,
      publish_requested: false,
      accepted_incomplete: false,
      missing_items: [],
      note: null,
    }
    let itemId: string
    if (previous) {
      const { data, error } = await client.from('ai_import_items').update(lock).eq('id', previous.id).eq('status', previous.status).select('id').maybeSingle()
      if (error) return failure(error)
      if (!data) return { ok: false, message: 'Khách sạn này vừa được người khác xử lý. Tải lại trang.' }
      itemId = (data as { id: string }).id
    } else {
      const { data, error } = await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: index, ...lock }).select('id').single()
      if (error) return error.code === '23505' ? { ok: false, message: 'Khách sạn này vừa được người khác bấm nhập. Tải lại trang.' } : failure(error)
      itemId = (data as { id: string }).id
    }

    let finished = false
    try {
      const note = importNote(job, draft, keys, raw.meta)
      let hotelId: string
      let expected: HotelLike
      if (target) {
        expected = applyFields(hotelLikeOf(target), draft, keys)
        const input = { ...target, ...expected, websiteId: target.websiteId, supplierId, verificationNote: [target.verificationNote, note].filter(Boolean).join('\n').slice(0, 4000) }
        await service.save(actor, target.id, input, newRequestId())
        hotelId = target.id
      } else {
        expected = applyFields(blankHotel(), draft, keys)
        const refs = await service.listForAdmin(actor, cmsWebsiteId(), 'HOTEL')
        const input = {
          ...expected,
          websiteId: cmsWebsiteId(),
          kind: 'HOTEL' as const,
          areaId: decision.areaId!,
          slug: uniqueSlug(draft.slug, refs.items.map((h) => h.slug)),
          name: draft.name,
          summary: expected.summary || `${draft.name}: thông tin đang được Minh Việt cập nhật.`,
          facts: [],
          roomTypes: [],
          itinerary: [],
          gallery: [],
          isFeatured: false,
          position: 0,
          status: 'DRAFT' as const,
          supplierId,
          verificationNote: note,
        }
        if (!expected.summary) expected = { ...expected, summary: input.summary }
        hotelId = await service.save(actor, null, input, newRequestId())
      }
      const { error: doneError } = await client.from('ai_import_items').update({ status: 'imported', target_showroom_item_id: hotelId }).eq('id', itemId)
      if (doneError) throw new Error(`Đã ghi khách sạn ${hotelId} nhưng không ghi được kết quả: ${doneError.message}`)
      finished = true
      const modeLabel = decision.mode === 'fill_existing' ? `điền ${keys.length} ô vào khách sạn có sẵn` : 'tạo khách sạn nháp mới'
      await logEvent(client, { jobId: id, itemIndex: index, step: 'import', detail: { mode: modeLabel } })
      await audit(actor, 'ai_import.hotel_imported', id, `Khách sạn ${index + 1} "${draft.name}" → ${hotelId} (${modeLabel}): ${keys.join(', ')}`.slice(0, 500))

      // Kiểm tra sau nhập.
      let mismatches = 0
      try {
        const saved = await service.getForAdmin(actor, hotelId)
        const verification = verifyHotelFields(expected, hotelLikeOf(saved), keys, target ? undefined : { expected: draft.name, got: saved.name })
        mismatches = verification.mismatches.length
        const { error: verifyError } = await client.from('ai_import_items').update({ verify_status: verification.ok ? 'ok' : 'mismatch', verification }).eq('id', itemId)
        if (verifyError) console.error('[ai-import] hotel verification not saved', { code: verifyError.code })
        await logEvent(client, { jobId: id, itemIndex: index, step: 'verify', outcome: verification.ok ? 'ok' : 'warning', detail: { mismatches } })
        if (!verification.ok) await alertMismatch({ jobId: id, tourId: hotelId, tourName: draft.name, published: saved.status === 'PUBLISHED', mismatches: verification.mismatches, kind: 'hotel' })
      } catch (error) {
        await logEvent(client, { jobId: id, itemIndex: index, step: 'verify', outcome: 'failed', detail: { error: error instanceof Error ? error.message.slice(0, 300) : 'lỗi' } })
      }

      await closeHotelJobIfDone(client, job, checks.rawItems.length)
      refresh(id)
      expirePublicData('showroom')
      revalidatePath('/admin/showroom')
      revalidatePath('/hotels', 'layout')
      // Same as Admin → Showroom saves: a hotel shown on the web must reach the sitemap without the 1-hour wait.
      revalidatePath('/sitemap.xml')
      return {
        ok: true,
        message: [
          target ? `Đã điền ${keys.length} ô vào "${target.name}"${target.status === 'PUBLISHED' ? ' (đang hiển thị: thay đổi lên web ngay)' : ''}.` : `Đã tạo khách sạn NHÁP "${draft.name}".`,
          mismatches ? `Kiểm tra sau nhập thấy ${mismatches} chỗ lệch (đã báo nhóm Vận hành).` : '',
          target ? '' : 'Mở khách sạn, chọn 6–20 ảnh, đọc lại phần AI viết rồi mới bấm Đăng.',
        ]
          .filter(Boolean)
          .join(' '),
        tourIds: [hotelId],
      }
    } catch (error) {
      const reason = (error instanceof Error ? error.message : 'Không ghi được').slice(0, 1500)
      const { error: failError } = await client.from('ai_import_items').update({ status: 'failed', error: reason }).eq('id', itemId)
      if (!failError) finished = true
      await logEvent(client, { jobId: id, itemIndex: index, step: 'import', outcome: 'failed', detail: { error: reason } })
      refresh(id)
      return { ok: false, message: `Không nhập được: ${reason}. Sửa rồi bấm "Thử lại".` }
    } finally {
      if (!finished) {
        await client.from('ai_import_items').update({ status: 'failed', error: 'Nhập bị dừng giữa chừng, bấm nhập lại' }).eq('id', itemId).eq('status', 'importing')
        refresh(id)
      }
    }
  } catch (error) {
    return failure(error)
  }
}

async function loadService(client: SupabaseClient) {
  return { service: new ShowroomService(new ShowroomRepository(client as never), client as never, recordAuditLog) }
}

/** "Từ chối khách sạn này" (index) or every hotel still open (index = null). Always with a reason. */
export async function rejectHotelAction(id: string, index: number | null, note: string): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id) || (index !== null && (!Number.isInteger(index) || index < 0 || index >= 200))) return { ok: false, message: 'Khách sạn không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người duyệt mới từ chối được.' }
    const checked = checkReason(findAction(AI_IMPORT_PIPELINE, 'reject')!, note)
    if (!checked.ok) return { ok: false, message: checked.message }
    const loaded = await hotelContext(id)
    if (!loaded.ok) return loaded
    const { client, job, items } = loaded
    const rawItems = job.hotelChecks?.rawItems ?? []
    const targets = index === null ? rawItems.map((_, i) => i) : [index]
    if (index !== null && index >= rawItems.length) return { ok: false, message: 'Không có khách sạn này trong bản nháp.' }
    let done = 0
    for (const i of targets) {
      const previous = items.find((it) => it.index === i)
      if (previous && previous.status !== 'failed' && !(previous.status === 'rejected' && index !== null)) continue
      const name = String(rawItems[i]?.draft.name ?? '').slice(0, 300)
      const { error } = previous
        ? await client.from('ai_import_items').update({ status: 'rejected', note: checked.reason }).eq('id', previous.id).eq('status', previous.status)
        : await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: i, status: 'rejected', note: checked.reason, tour_name: name })
      if (error) return error.code === '23505' ? { ok: false, message: 'Khách sạn này vừa được người khác xử lý. Tải lại trang.' } : failure(error)
      done += 1
    }
    await logEvent(client, { jobId: id, itemIndex: index, step: 'reject', detail: { hotels: done, reason: checked.reason } })
    await audit(actor, index === null ? 'ai_import.rejected' : 'ai_import.hotel_rejected', id, `${index === null ? 'Các khách sạn còn lại' : `Khách sạn ${index + 1}`}: ${checked.reason}`.slice(0, 500))
    await closeHotelJobIfDone(client, job, rawItems.length)
    refresh(id)
    return { ok: true, message: index === null ? `Đã từ chối ${done} khách sạn còn lại.` : `Đã từ chối khách sạn ${index + 1}.` }
  } catch (error) {
    return failure(error)
  }
}
