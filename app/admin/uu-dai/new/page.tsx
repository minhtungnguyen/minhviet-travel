import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { DealForm } from '@/components/admin/deals/deal-form'
import { listMediaOptions, loadDealAdmin } from '@/app/admin/uu-dai/load'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { SupplierDocRepository } from '@/lib/suppliers/documents/repository'
import { SupplierDocService } from '@/lib/suppliers/documents/service'
import { promotionToDealPrefill, type DealPrefill } from '@/lib/suppliers/documents/model'

export const metadata: Metadata = { title: 'Thêm ưu đãi | Minh Việt Travel Admin' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** ?tu-khuyen-mai=<id>: start from a supplier promotion (names + dates only, read through RLS). */
async function promotionPrefill(docId: string | undefined): Promise<DealPrefill | null> {
  if (!docId || !UUID.test(docId)) return null
  const actor = await resolveActor()
  if (!SupplierDocService.canRead(actor)) return null
  const doc = await new SupplierDocRepository(await getServerSupabaseClient()).findById(docId).catch(() => null)
  return doc && doc.kind === 'PROMOTION' ? promotionToDealPrefill(doc) : null
}

export default async function NewDealPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await loadDealAdmin()
  if (!ctx.can.create || !ctx.website || !ctx.category) return <AdminUnauthorized />
  const params = await searchParams
  const fromPromo = typeof params['tu-khuyen-mai'] === 'string' ? params['tu-khuyen-mai'] : undefined
  const [media, prefill] = await Promise.all([listMediaOptions(ctx.db), promotionPrefill(fromPromo)])
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="font-display text-2xl font-bold text-foreground">Thêm ưu đãi</h1>
      {prefill && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Đã điền sẵn tên, thời hạn và điều kiện từ khuyến mại của nhà cung cấp. Phần mô tả hãy tự viết cho khách:{' '}
          <b>không chép giá net, hoa hồng hay tên đại lý</b>. Bài vẫn là bản nháp cho đến khi được duyệt đăng.
        </p>
      )}
      <DealForm websiteId={ctx.website.id} categoryId={ctx.category.id} media={media} can={ctx.can} prefill={prefill} />
    </div>
  )
}
