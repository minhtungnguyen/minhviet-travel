import type { Metadata } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { VisaCatalogPanel } from '@/components/admin/visa-catalog-panel'
import { MAIN_SITE_WEBSITE_ID } from '@/lib/faq/faq-pages'
import { visaCatalogRegions } from '@/lib/visa/visa-catalog'
import { VISA_CATALOG_COLUMNS, parseVisaCatalogRow, type VisaCatalogRow } from '@/lib/visa/visa-catalog-schema'

export const metadata: Metadata = { title: 'Danh mục visa | Minh Việt Travel Admin' }

export default async function AdminVisaCatalogPage() {
  const actor = await resolveActor()
  const canWrite = hasPermission(actor, 'cms.page.update')
  if (!canWrite && !hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const supabase = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const { data, error } = await supabase
    .from('visa_catalog_entries')
    .select(VISA_CATALOG_COLUMNS)
    .eq('website_id', MAIN_SITE_WEBSITE_ID)
    .neq('status', 'ARCHIVED')
    .order('position')
  const rows = (data ?? []).map(parseVisaCatalogRow).filter((r): r is VisaCatalogRow => r !== null)
  const tableMissing = Boolean(error && /does not exist|schema cache/i.test(error.message))

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Danh mục visa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Các nước và dịch vụ hiển thị ở mục &quot;Tất cả visa Minh Việt nhận làm&quot; và &quot;Visa cho người nước ngoài&quot; trên trang
          /visa. Thay đổi lên website trong vòng vài phút. Khi CMS chưa có dữ liệu, website dùng danh mục mặc định có sẵn.
        </p>
        <p className="mt-2 rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          Không ghi giá, tên hay logo đối tác. Khách luôn bấm &quot;Nhận báo giá&quot;. Hệ thống sẽ từ chối nội dung có dạng giá tiền.
        </p>
      </div>

      {tableMissing ? (
        <p className="rounded-lg bg-secondary px-3.5 py-3 text-sm text-secondary-foreground">
          Bảng danh mục visa chưa có trên cơ sở dữ liệu này (migration 0025 chưa chạy). Website vẫn hiển thị danh mục mặc định trong mã.
        </p>
      ) : error ? (
        <p className="rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">Không đọc được danh mục visa: {error.message}</p>
      ) : (
        <VisaCatalogPanel rows={rows} regions={visaCatalogRegions} canWrite={canWrite} />
      )}
    </div>
  )
}
