import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { BannerForm } from '@/components/admin/banner/banner-form'
import { PROMO_PLACEMENTS, type PromoPlacement } from '@/lib/promo/promo-banners'
import { getAdminBanner } from '@/app/admin/banner/load'

export const metadata: Metadata = { title: 'Sửa banner | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function AdminBannerEdit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ vi_tri?: string }>
}) {
  const { id } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.banner.read')) return <AdminUnauthorized />
  const canManage = hasPermission(actor, 'cms.banner.manage')

  if (id === 'moi') {
    if (!canManage) return <AdminUnauthorized />
    const requested = (await searchParams).vi_tri
    const placement = PROMO_PLACEMENTS.includes(requested as PromoPlacement) ? (requested as PromoPlacement) : 'HOME_TOP'
    return <BannerForm initial={null} defaultPlacement={placement} canManage />
  }
  if (!UUID.test(id)) notFound()
  const banner = await getAdminBanner(id)
  if (!banner) notFound()
  return <BannerForm initial={banner} defaultPlacement={banner.placement} canManage={canManage} />
}
