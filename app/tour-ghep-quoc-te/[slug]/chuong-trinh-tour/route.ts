import { getGroupTour } from '@/lib/group-tours/repository'
import { programPdfResponse } from '@/lib/group-tours/program/handler'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** File "Chương trình tour chi tiết" (PDF theo mẫu Minh Việt) cho tour đang đăng. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const found = await getGroupTour('INTERNATIONAL', slug)
  if (!found) return new Response('Không tìm thấy tour', { status: 404 })
  return programPdfResponse(found.tour)
}
