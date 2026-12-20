import { hasPermission, resolveActor } from '@/shared/auth/session'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { programPdfResponse } from '@/lib/group-tours/program/handler'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Xem trước file chương trình (kể cả tour nháp) cho nhân viên có quyền xem
 * tour ghép. Same public-only builder as the website file: never supplier,
 * internal code or cost.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.read')) return new Response('Bạn chưa có quyền xem tour ghép', { status: 403 })
  const { id } = await params
  const { service } = await loadGroupTourAdmin()
  const tour = await service.getForAdmin(actor, id).catch(() => null)
  if (!tour) return new Response('Không tìm thấy tour', { status: 404 })
  return programPdfResponse(tour, { preview: true })
}
