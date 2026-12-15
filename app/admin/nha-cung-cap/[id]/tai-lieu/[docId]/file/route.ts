import { NextResponse, type NextRequest } from 'next/server'
import { resolveActor } from '@/shared/auth/session'
import { AppError } from '@/shared/errors/app-error'
import { newRequestId } from '@/shared/http/request-id'
import { supplierDocContext } from '@/lib/suppliers/documents/wire'

/** Opens a supplier file: permission + RLS checked, locked files logged, then a 5-minute signed link. */
export async function GET(_req: NextRequest, context: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await context.params
  try {
    const actor = await resolveActor()
    const { service, suppliers } = await supplierDocContext()
    const supplier = await suppliers.findById(id)
    if (!supplier) return new NextResponse('Không tìm thấy nhà cung cấp', { status: 404 })
    const url = await service.openFile(actor, supplier.websiteId, supplier.id, docId, newRequestId())
    return NextResponse.redirect(url, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof AppError && error.code === 'FORBIDDEN') return new NextResponse('Bạn chưa có quyền mở tài liệu này', { status: 403 })
    if (error instanceof AppError && error.code === 'NOT_FOUND') return new NextResponse('Không tìm thấy tài liệu', { status: 404 })
    if (error instanceof AppError && error.code === 'UNAUTHENTICATED') return new NextResponse('Cần đăng nhập', { status: 401 })
    return new NextResponse('Không mở được tài liệu', { status: 502 })
  }
}
