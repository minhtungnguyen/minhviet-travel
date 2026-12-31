'use server'

import { revalidatePath } from 'next/cache'
import { z, ZodError } from 'zod'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import type { ActorContext } from '@/shared/auth/guards'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { connectBot } from '@/lib/ai-marketing/telegram/webhook'
import { makeStartCode } from '@/lib/ai-marketing/telegram/card'
import { sheetIdFrom } from '@/lib/scheduled-combos/sheet-sync'
import { SHAREPOINT_LINK } from '@/lib/google-sheets/download'
import { docIdFrom, priceSheetInputSchema, upcoming } from '@/lib/supplier-sheets/model'
import { revalidatePublicTours } from '@/lib/group-tours/revalidate'
import { GroupTourService } from '@/modules/group-tours/application/group-tour.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { GroupTourCostRepository } from '@/lib/group-tour-costs/repository'
import { GroupTourCostService } from '@/lib/group-tour-costs/service'
import { pickDates, rowDays } from '@/lib/supplier-sheets/add-dates'
import { approvedDepartures, costInputs, nextKept, reviewCosts, reviewTour, sameRow } from '@/lib/supplier-sheets/review'
import { doubtfulLink, followedProgram, linkedProgram, linkRows, namesDiffer, routeDiffers, sameSheetRow } from '@/lib/supplier-sheets/seats'
import { readSheetNow, refreshTourSeats } from '@/lib/supplier-sheets/run'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { GROUP_CODE, GROUP_PERMISSION } from '@/lib/supplier-sheets/telegram-group'
import { SeatRequestStore } from '@/lib/seat-requests/store'
import { SupplierRepository } from '@/lib/suppliers/repository'

export type SheetActionResult = { ok: true; message: string; url?: string } | { ok: false; message: string }

async function run(work: (actor: ActorContext) => Promise<{ message: string; url?: string }>): Promise<SheetActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, GROUP_PERMISSION)) return { ok: false, message: 'Cần quyền sửa giá vốn để làm việc này.' }
    const result = await work(actor)
    revalidatePath('/admin/nha-cung-cap', 'layout')
    return { ok: true, ...result }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

async function readAndTell(websiteId: string, id: string, saved: string) {
  const o = await readSheetNow(websiteId, id)
  if (!o.ok) return `${saved}Chưa đọc được bảng: ${o.error}`
  return `${saved}Đã đọc bảng${o.changes ? `, ${o.changes} chương trình thay đổi so với lần trước${o.linked ? ', đã báo Telegram' : ' (chưa nối nhóm Telegram nên chưa báo)'}` : ''}.`
}

/** The supplier is looked up again here: the website id is never taken from the browser. */
async function supplierOf(supplierId: string) {
  const client = await getServerSupabaseClient()
  const supplier = await new SupplierRepository(client).findById(supplierId)
  if (!supplier) throw new Error('Không tìm thấy nhà cung cấp.')
  return { store: new PriceSheetStore(client), supplier }
}

export async function savePriceSheetAction(supplierId: string, id: string | null, raw: unknown): Promise<SheetActionResult> {
  return run(async (actor) => {
    const input = priceSheetInputSchema.parse(raw)
    const plain = input.link.split(/[?#]/)[0]
    const docId = docIdFrom(input.link)
    const sheetId = docId ?? (SHAREPOINT_LINK.test(plain) ? plain : sheetIdFrom(input.link))
    if (!sheetId) throw new Error('Chưa nhận ra link. Dùng link Google Sheet (https://docs.google.com/spreadsheets/d/...), Google Tài liệu (https://docs.google.com/document/d/...) hoặc link Excel trên SharePoint (https://....sharepoint.com/:x:/...).')
    const { store, supplier } = await supplierOf(supplierId)
    if (!supplier.serviceTypes.includes(input.categoryKey)) throw new Error('Nhà cung cấp này chưa thuộc mảng đó. Chọn nhóm cho nhà cung cấp trước.')
    const savedId = await store.save(supplier.websiteId, supplierId, id, { ...input, sheetId, sourceType: docId ? 'DOC' : 'SHEET' })
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: supplier.websiteId, action: id ? 'supplier.price_sheet.updated' : 'supplier.price_sheet.created', entityType: 'supplier', entityId: supplierId, requestId: newRequestId(), source: 'admin-ui', reason: `${supplier.code} ${input.categoryKey}` })
    return { message: input.enabled ? await readAndTell(supplier.websiteId, savedId, 'Đã lưu. ') : 'Đã lưu, đang tạm dừng theo dõi.' }
  })
}

export async function readPriceSheetAction(supplierId: string, id: string): Promise<SheetActionResult> {
  return run(async () => {
    const { store, supplier } = await supplierOf(supplierId)
    if (!(await store.list({ supplierId }))?.some((s) => s.id === id)) throw new Error('Không tìm thấy bảng này.')
    return { message: await readAndTell(supplier.websiteId, id, '') }
  })
}

/** `program` = null ends the link; the tour then shows "Nhận khách" again. */
export async function linkTourProgramAction(supplierId: string, tourId: string, target: { priceSheetId: string; programKey: string; programTab?: string } | null): Promise<SheetActionResult> {
  return run(async (actor) => {
    const { store, supplier } = await supplierOf(supplierId)
    const tour = (await store.supplierTours(supplierId, todayInVietnam())).find((t) => t.id === tourId)
    if (!tour) throw new Error('Tour này không thuộc nhà cung cấp.')
    const program = target && linkedProgram(target, (await store.list({ supplierId }))?.find((s) => s.id === target.priceSheetId)?.programs ?? [])
    if (target && !program) throw new Error('Không còn thấy chương trình này trong bảng. Tải lại trang rồi chọn lại.')
    await store.linkTour(tourId, target && program ? { priceSheetId: target.priceSheetId, programKey: program.key, programTab: program.tab, programName: program.name } : null)
    const rows = await refreshTourSeats(supplier.websiteId, tourId)
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: supplier.websiteId, action: target ? 'group_tour.seats.linked' : 'group_tour.seats.unlinked', entityType: 'group_tour', entityId: tourId, requestId: newRequestId(), source: 'admin-ui', reason: program?.name.slice(0, 200) })
    revalidatePath('/admin/tour-ghep', 'layout')
    if (!target) return { message: 'Đã bỏ nối. Tour trở lại cách ghi như trước.' }
    const doubt = program && doubtfulLink(tour, program, todayInVietnam())
    if (doubt) return { message: `Đã nối, nhưng cần xem lại. ${doubt}` }
    const asks = await new SeatRequestStore(await getServerSupabaseClient()).supplierAsks(supplierId)
    if (asks && !rows.length) return { message: 'Đã nối. Bảng này không ghi số chỗ, web ghi "Liên hệ để biết chỗ" và mời khách hỏi.' }
    return { message: rows.length ? `Đã nối. Có tình trạng chỗ của ${rows.length} ngày, web cập nhật ngay.` : 'Đã nối. Bảng này chưa ghi số chỗ cho chương trình, web vẫn ghi "Nhận khách".' }
  })
}

const rowRefSchema = z.object({ priceSheetId: z.string().uuid(), programKey: z.string().min(1), programTab: z.string().optional() })
const addRowsSchema = z.object({
  priceSheetId: z.string().uuid(),
  rows: z
    .array(
      rowRefSchema.omit({ priceSheetId: true }).extend({
        /** The row's dates and prices as the person saw them. */
        seen: z.array(z.object({ date: z.string(), price: z.number().optional() })).min(1).max(400),
        /** Dates left unticked: another flight, another programme. */
        skip: z.array(z.string()).max(400).default([]),
      }),
    )
    .min(1)
    .max(60),
})

/**
 * "Thêm ngày vào tour đã có": the tour follows these rows from now on, and
 * their ticked dates go into it at once, with the prices the person just saw.
 * No AI. Dates the tour already has, or with an odd price, wait in "Chờ duyệt lên web";
 * unticked dates are remembered as "Giữ như web", so nobody is asked about them until their price changes.
 */
export async function addRowDatesAction(supplierId: string, tourId: string, raw: unknown): Promise<SheetActionResult> {
  return run(async (actor) => {
    const input = addRowsSchema.parse(raw)
    const today = todayInVietnam()
    const { store, supplier } = await supplierOf(supplierId)
    const [sheets, targets, links] = await Promise.all([store.list({ supplierId }), store.datesTargets(supplierId, today), store.tourLinks({ tourId })])
    const programs = sheets?.find((s) => s.id === input.priceSheetId)?.programs ?? []
    const tour = targets.find((t) => t.id === tourId)
    if (!tour) throw new Error('Tour này không thuộc nhà cung cấp, hoặc bán theo lịch lặp hay theo hạng nên không thêm ngày từ bảng được.')
    if (!hasPermission(actor, 'group_tour.manage') || (tour.status === 'PUBLISHED' && !hasPermission(actor, 'group_tour.publish'))) throw new Error('Bạn chưa có quyền sửa tour này.')
    const chosen = input.rows.map(({ seen, skip, ...ref }) => {
      const program = linkedProgram(ref, programs)
      if (!program || program.daily || JSON.stringify(upcoming(program, today).map((d) => [d.date, d.price])) !== JSON.stringify(seen.map((d) => [d.date, d.price]))) throw new Error('Bảng vừa thay đổi. Tải lại trang rồi xem lại ngày và giá.')
      if (namesDiffer(tour.name, program)) throw new Error('Tên chương trình không giống tên tour. Chọn lại tour.')
      if (routeDiffers(tour.name, program)) throw new Error('Dòng này đi theo thứ tự khác với tour đã chọn. Chọn lại tour.')
      const days = rowDays(program)
      if (days && days !== tour.days) throw new Error(`Chương trình này ${days} ngày, tour đã chọn ${tour.days} ngày. Chọn lại tour.`)
      return { program, skip, row: { programKey: program.key, programTab: program.tab, programName: program.name } }
    })

    const [link] = links ?? []
    if (link && link.priceSheetId !== input.priceSheetId) throw new Error('Tour này đang theo một bảng khác của nhà cung cấp.')
    const fresh = chosen.map((c) => c.row).filter((row, i, all) => !(link && linkRows(link).some((r) => sameSheetRow(r, row))) && all.findIndex((r) => sameSheetRow(r, row)) === i)
    if (fresh.length) await store.linkTour(tourId, link ? { ...link, also: [...(link.also ?? []), ...fresh] } : { ...fresh[0], priceSheetId: input.priceSheetId, also: fresh.slice(1) })

    const { client, tour: full } = await reviewed(tourId)
    const { add, wait, left, kept: nowKept } = pickDates(full, chosen, today)
    // Dates the tour had from elsewhere: nothing is taken off, but the person should know why they get asked.
    const others = full.published ? reviewTour(full, followedProgram(full.link, programs), full.kept, today).rows.filter((r) => r.kind === 'GONE').length : 0
    if (add.length) {
      await new GroupTourService(new GroupTourRepository(client), client, recordAuditLog).mergeApprovedDates(actor, tourId, approvedDepartures(full, add.map((r) => ({ ...r, prices: r.suggested })), followedProgram(full.link, programs)), newRequestId())
      if (full.published) revalidatePublicTours()
      await saveCosts(actor, tourId, add.map((r) => r.date)).catch(() => 0)
    }
    if (JSON.stringify(nowKept) !== JSON.stringify(full.kept)) await store.saveKept(tourId, nowKept)
    await refreshTourSeats(supplier.websiteId, tourId)
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: supplier.websiteId, action: 'group_tour.sheet_row.added', entityType: 'group_tour', entityId: tourId, requestId: newRequestId(), source: 'admin-ui', reason: `${chosen[0].program.name}: ${add.map((r) => r.date).join(', ')}`.slice(0, 500) })
    revalidatePath('/admin/tour-ghep', 'layout')
    return {
      message: [
        add.length ? `Đã thêm ${add.length} ngày vào tour "${full.name}"${full.published ? ', web cập nhật ngay' : ' (bản nháp)'}.` : `Không có ngày mới nào vào tour "${full.name}".`,
        wait ? (full.published ? `${wait} ngày có giá khác tour, đang chờ duyệt ở trang Nhắc lịch.` : `${wait} ngày có giá khác tour: mở tour để sửa.`) : '',
        left ? `${left} ngày không chọn được để riêng, chỉ hỏi lại khi họ đổi giá.` : '',
        others ? `${others} ngày khác của tour không có trong các dòng đang theo: nếu bảng ghi ở dòng khác thì thêm dòng đó, trang Nhắc lịch sẽ thôi hỏi bỏ ngày.` : '',
        chosen.length > 1 ? `Từ giờ tour theo ${chosen.length} dòng này trong bảng.` : 'Từ giờ tour theo cả dòng này trong bảng.',
      ].filter(Boolean).join(' '),
    }
  })
}

/** The tour stops following one of its extra rows. Its dates stay until someone approves taking them off. */
export async function dropTourRowAction(supplierId: string, tourId: string, rawRow: unknown): Promise<SheetActionResult> {
  return run(async (actor) => {
    const row = rowRefSchema.omit({ priceSheetId: true }).parse(rawRow)
    const { store, supplier } = await supplierOf(supplierId)
    if (!(await store.datesTargets(supplierId, todayInVietnam())).some((t) => t.id === tourId)) throw new Error('Tour này không thuộc nhà cung cấp.')
    const [link] = (await store.tourLinks({ tourId })) ?? []
    if (!link?.also?.some((r) => sameSheetRow(r, row))) throw new Error('Tour không còn theo dòng này. Tải lại trang.')
    await store.linkTour(tourId, { ...link, also: link.also.filter((r) => !sameSheetRow(r, row)) })
    await refreshTourSeats(supplier.websiteId, tourId)
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: supplier.websiteId, action: 'group_tour.sheet_row.removed', entityType: 'group_tour', entityId: tourId, requestId: newRequestId(), source: 'admin-ui', reason: row.programKey.slice(0, 200) })
    return { message: 'Tour không theo dòng đó nữa. Ngày của dòng đó vẫn còn trên web; trang Nhắc lịch sẽ hỏi có bỏ hay không.' }
  })
}

/** Opens Telegram's own "add the bot to a group" screen; the group is saved when Telegram sends the code back. */
export async function linkSupplierGroupAction(): Promise<SheetActionResult> {
  return run(async (actor) => {
    const { token, username } = await connectBot()
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, action: 'supplier.telegram_group.link_requested', entityType: 'user_profile', entityId: actor.userId, requestId: newRequestId(), source: 'admin-ui' })
    return { url: `https://t.me/${username}?startgroup=${makeStartCode(token, actor.userId, Date.now(), GROUP_CODE)}`, message: 'Bấm nút bên dưới, chọn nhóm "Nhắc lịch nhà cung cấp" rồi xác nhận thêm bot. Liên kết có hiệu lực 15 phút.' }
  })
}

const price = z.number().int().nonnegative().max(10_000_000_000).optional()
const rowSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), kind: z.enum(['NEW', 'PRICE', 'GONE']), web: price, sheet: price })
const decisionSchema = z.object({
  approve: z.array(rowSchema.extend({ prices: z.object({ adult: price, child: price, infant: price }) })).max(400),
  keep: z.array(rowSchema).max(400),
})

async function reviewed(tourId: string) {
  const client = await getServerSupabaseClient()
  const store = new PriceSheetStore(client)
  const tour = (await store.linkedTours({ tourId }))?.[0]
  const sheet = tour && (await store.byId(tour.link.priceSheetId))
  if (!tour || !sheet) throw new Error('Tour này không còn nối với bảng nào. Tải lại trang.')
  return { client, store, tour, sheet, program: followedProgram(tour.link, sheet.programs ?? []), today: todayInVietnam() }
}

const CHANGED = 'Bảng hoặc tour vừa thay đổi. Tải lại trang rồi xem lại trước khi duyệt.'

/** Adult cost of these dates = table price minus Com. A cost typed by hand is left alone. */
async function saveCosts(actor: ActorContext, tourId: string, dates: string[]) {
  const { client, tour, sheet, program, today } = await reviewed(tourId)
  const inputs = costInputs(tour, reviewCosts(tour, program, today).filter((r) => dates.includes(r.date)))
  const service = new GroupTourCostService(new GroupTourCostRepository(client), recordAuditLog)
  for (const input of inputs) await service.save(actor, sheet.websiteId, tourId, input, newRequestId())
  if (inputs.length) revalidatePath(`/admin/tour-ghep/${tourId}`)
  return inputs.length
}

export async function approveCostsAction(tourId: string, raw: unknown): Promise<SheetActionResult> {
  return run(async (actor) => {
    const wanted = z.array(z.object({ date: z.string(), cost: z.number().int() })).min(1).max(400).parse(raw)
    const { tour, program, today } = await reviewed(tourId)
    const rows = reviewCosts(tour, program, today).filter((r) => !r.byHand)
    if (wanted.some((w) => !rows.some((r) => r.date === w.date && r.cost === w.cost))) throw new Error(CHANGED)
    return { message: `Đã ghi giá vốn ${await saveCosts(actor, tourId, wanted.map((w) => w.date))} ngày của tour ${tour.name}.` }
  })
}

/** "Duyệt lên web" and "Giữ như web". Only rows that still stand exactly as the person saw them are accepted. */
export async function decideReviewAction(tourId: string, raw: unknown): Promise<SheetActionResult> {
  return run(async (actor) => {
    const { approve, keep } = decisionSchema.parse(raw)
    if (!approve.length && !keep.length) throw new Error('Chọn ít nhất một ngày.')
    if (approve.some((a) => a.kind !== 'GONE' && !a.prices.adult)) throw new Error('Giá người lớn chưa có ở một ngày đã chọn.')
    const { client, store, tour, sheet, program, today } = await reviewed(tourId)
    const { rows } = reviewTour(tour, program, tour.kept, today)
    if ([...approve, ...keep].some((d) => !rows.some((r) => sameRow(r, d)))) throw new Error(CHANGED)
    if (approve.length) {
      await new GroupTourService(new GroupTourRepository(client), client, recordAuditLog).mergeApprovedDates(actor, tourId, approvedDepartures(tour, approve, program), newRequestId())
      revalidatePublicTours()
    }
    const kept = nextKept(tour.kept, keep, approve, today)
    if (JSON.stringify(kept) !== JSON.stringify(tour.kept)) await store.saveKept(tourId, kept)
    // "Giữ như web" opens a date again that was closed because the list dropped it.
    if (sheet.sourceType === 'DOC') await refreshTourSeats(sheet.websiteId, tourId)
    // The new dates have an id only now. The website is right already: a failure here just leaves the cost waiting in the list.
    const dates = approve.filter((a) => a.kind !== 'GONE').map((a) => a.date)
    const costs = dates.length ? await saveCosts(actor, tourId, dates).catch(() => 0) : 0
    return { message: approve.length ? `Đã lên web ${approve.length} ngày của tour ${tour.name}${costs ? `, ghi giá vốn ${costs} ngày` : ''}. File chương trình tự theo sau vài phút.` : `Đã giữ như web ${keep.length} ngày. Chỉ hỏi lại khi nhà cung cấp đổi giá khác.` }
  })
}
