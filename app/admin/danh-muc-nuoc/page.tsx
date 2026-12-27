import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { CountryManager } from '@/components/admin/countries/country-manager'
import { countToursByCountry, loadSharedCountries } from '@/lib/countries/load'

export const metadata: Metadata = { title: 'Danh mục nước | Minh Việt Travel Admin' }

export default async function CountriesPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'master_data.manage')) return <AdminUnauthorized />
  const client = await getServerSupabaseClient()
  const countries = await loadSharedCountries(client)
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Danh mục nước</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Một danh sách nước dùng chung cho cả hệ thống. Đổi tên ở đây một lần, mọi tour ghép quốc tế đổi theo. Nước không xóa, chỉ chuyển sang
          &quot;Đang ẩn&quot; để không hiện khi chọn.
        </p>
      </div>
      {countries ? (
        <CountryManager countries={countries} usage={await countToursByCountry(client, countries)} />
      ) : (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Danh mục nước chưa bật: cần chạy migration 0067 trên database (chờ chủ dự án duyệt).</p>
      )}
    </div>
  )
}
