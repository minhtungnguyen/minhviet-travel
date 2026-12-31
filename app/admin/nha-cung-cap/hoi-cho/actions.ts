'use server'

import { revalidatePath } from 'next/cache'
import { z, ZodError } from 'zod'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import type { ActorContext } from '@/shared/auth/guards'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { GroupTourCostRepository } from '@/lib/group-tour-costs/repository'
import { GroupTourCostService } from '@/lib/group-tour-costs/service'
import { formatDate, formatVnd, todayInVietnam } from '@/lib/group-tours/derive'
import { revalidatePublicTours } from '@/lib/group-tours/revalidate'
import type { SeatRequest } from '@/lib/seat-requests/model'
import { tellResult, tellTask } from '@/lib/seat-requests/notify'
import { SeatRequestStore } from '@/lib/seat-requests/store'
import { SupplierRepository } from '@/lib/suppliers/repository'

export type SeatActionResult = { ok: boolean; message: string }

async function run(permission: string, work: (actor: ActorContext, store: SeatRequestStore) => Promise<string>): Promise<SeatActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, permission)) return { ok: false, message: 'Bạn chưa có quyền làm việc này.' }
    const message = await work(actor, new SeatRequestStore(await getServerSupabaseClient()))
    revalidatePath('/admin/nha-cung-cap', 'layout')
    return { ok: true, message }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

const audit = (actor: ActorContext, websiteId: string, action: string, entityType: string, entityId: string, reason: string) =>
  recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId, action, entityType, entityId, requestId: newRequestId(), source: 'admin-ui', reason: reason.slice(0, 500) })

async function websiteOf(supplierId: string) {
  const supplier = await new SupplierRepository(await getServerSupabaseClient()).findById(supplierId)
  if (!supplier) throw new Error('Không tìm thấy nhà cung cấp.')
  return supplier.websiteId
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Chọn ngày khởi hành.')

/** "Thêm việc hỏi chỗ": a customer asked by phone or Zalo. */
export async function addSeatRequestAction(tourId: string, rawDate: string): Promise<SeatActionResult> {
  return run('supplier.read', async (actor, store) => {
    const date = isoDate.parse(rawDate)
    if (date < todayInVietnam()) throw new Error('Ngày khởi hành đã qua.')
    const request = await store.create(z.string().uuid('Chọn tour.').parse(tourId), date)
    if (!request) return 'Ngày này đang có trong danh sách chờ hỏi.'
    const websiteId = await websiteOf(request.supplierId)
    await audit(actor, websiteId, 'supplier.seats.ask_added', 'group_tour', request.tourId, `Khởi hành ${date}`)
    const told = await tellTask(websiteId, request).catch(() => false)
    return `Đã thêm việc hỏi chỗ ngày ${formatDate(date).dmy}${told ? ', đã báo Telegram' : ''}.`
  })
}

export async function seatNoReplyAction(id: string): Promise<SeatActionResult> {
  return run('supplier.read', async (_actor, store) => {
    await store.noReply(z.string().uuid().parse(id))
    return 'Đã ghi là họ chưa trả lời. Sau 4 giờ làm việc nữa hệ thống nhắc lại một lần.'
  })
}

const answerSchema = z.object({
  status: z.enum(['OPEN', 'FULL']),
  seatsLeft: z.number().int().min(1, 'Số chỗ phải từ 1.').max(1000, 'Số chỗ tối đa 1.000.').optional(),
  com: z.number().int().min(1).max(1_000_000_000).optional(),
})

/** Com per adult: cost of that date = our price minus Com. Never kept with the question itself. */
async function saveCom(actor: ActorContext, websiteId: string, request: SeatRequest, com: number): Promise<string> {
  const client = await getServerSupabaseClient()
  const departure = (await new GroupTourRepository(client).findById(request.tourId))?.departures.find((d) => d.departureDate === request.date)
  if (!departure?.id || !departure.priceAdult) return ' Chưa ghi được Com vì ngày này chưa có giá người lớn trên web.'
  if (com >= departure.priceAdult) return ' Chưa ghi Com vì số Com bằng hoặc lớn hơn giá bán. Kiểm tra lại số.'
  const repository = new GroupTourCostRepository(client)
  const saved = (await repository.list(request.tourId))?.find((c) => c.departureId === departure.id)
  await new GroupTourCostService(repository, recordAuditLog).save(
    actor,
    websiteId,
    request.tourId,
    { departureId: departure.id, costAdult: departure.priceAdult - com, costChild: saved?.costChild, costInfant: saved?.costInfant, costSingleSupplement: saved?.costSingleSupplement, commissionNote: `Com ${formatVnd(com)} mỗi khách`, note: `Theo lần hỏi chỗ ngày ${formatDate(todayInVietnam()).dmy}` },
    newRequestId(),
  )
  revalidatePath(`/admin/tour-ghep/${request.tourId}`)
  return ' Đã ghi giá vốn theo Com.'
}

/** Also corrects an answer that was typed wrong. */
export async function answerSeatsAction(id: string, raw: unknown): Promise<SeatActionResult> {
  return run('supplier.read', async (actor, store) => {
    const input = answerSchema.parse(raw)
    if (input.com && !hasPermission(actor, 'group_tour.cost.update')) throw new Error('Bạn chưa có quyền ghi Com.')
    const before = await store.byId(z.string().uuid().parse(id))
    if (!before) throw new Error('Không còn thấy việc hỏi chỗ này. Tải lại trang.')
    const request = await store.answer(id, input.status, input.seatsLeft)
    if (!request) throw new Error('Chưa lưu được kết quả. Tải lại trang rồi thử lại.')
    revalidatePublicTours()
    const websiteId = await websiteOf(request.supplierId)
    await audit(actor, websiteId, 'supplier.seats.answered', 'group_tour', request.tourId, `Khởi hành ${request.date}: ${input.status === 'OPEN' ? 'còn chỗ' : 'hết chỗ'}`)
    // The website is right already: a failure below only leaves a note for the person.
    const cost = input.com ? await saveCom(actor, websiteId, request, input.com).catch(() => ' Chưa ghi được Com, mở tour để ghi giá vốn.') : ''
    // Pressing save twice, or correcting only the Com, does not ring the sales group again.
    const news = before.status !== request.status || before.seatsLeft !== request.seatsLeft
    const told = news && request.customers.length ? await tellResult(request).then(() => ' Đã báo nhóm bán hàng để gọi lại khách.', () => ' Chưa gửi được Telegram, anh/chị tự báo người chăm khách.') : ''
    return `${input.status === 'OPEN' ? 'Đã ghi còn chỗ. Web hiện "Nhận khách" trong 24 giờ rồi tự về "Liên hệ để biết chỗ".' : 'Đã ghi hết chỗ, web hiện "Hết chỗ" cho ngày này.'}${cost}${told}`
  })
}

export async function setSupplierAsksAction(supplierId: string, asks: boolean): Promise<SeatActionResult> {
  return run('supplier.manage', async (actor, store) => {
    const websiteId = await websiteOf(z.string().uuid().parse(supplierId))
    await store.setSupplierAsks(supplierId, asks === true)
    revalidatePublicTours()
    await audit(actor, websiteId, 'supplier.ask_seats.updated', 'supplier', supplierId, asks ? 'Phải hỏi số chỗ' : 'Không cần hỏi số chỗ')
    return asks ? 'Đã bật. Ngày nào chưa biết số chỗ, web ghi "Liên hệ để biết chỗ".' : 'Đã tắt. Web ghi "Nhận khách" như trước.'
  })
}
