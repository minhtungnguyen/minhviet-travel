import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Pencil } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { SupplierService } from '@/lib/suppliers/service'
import { SupplierDocService } from '@/lib/suppliers/documents/service'
import { supplierDocContext } from '@/lib/suppliers/documents/wire'
import { describeSupplier } from '@/lib/suppliers/describe'
import { loadSupplierLookups } from '@/lib/suppliers/lookups'
import { vietnamToday } from '@/lib/ai-import/job-model'
import { GroupTags } from '@/components/admin/suppliers/group-tags'
import { SupplierWorkInfo } from '@/components/admin/suppliers/supplier-work-info'
import { SupplierPriceSheets } from '@/components/admin/suppliers/supplier-price-sheets'
import { TourSeatLinks } from '@/components/admin/suppliers/tour-seat-links'
import { SupplierAskSeats } from '@/components/admin/suppliers/supplier-ask-seats'
import { SupplierProfile } from '@/components/admin/suppliers/supplier-profile'
import { listFileImports } from '@/lib/supplier-sheets/file-imports'
import { SeatRequestStore } from '@/lib/seat-requests/store'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'

export const metadata: Metadata = { title: 'Hồ sơ nhà cung cấp | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function SupplierProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const actor = await resolveActor()
  if (!SupplierService.canRead(actor)) return <AdminUnauthorized />
  const { client, service, suppliers, docs: docRepo } = await supplierDocContext()
  const row = await suppliers.findById(id)
  if (!row) notFound()
  const canReadTerms = SupplierService.canReadTerms(actor)
  const [lookups, contacts, terms] = await Promise.all([
    loadSupplierLookups(client, suppliers, row.websiteId),
    suppliers.listContacts({ supplierId: id }),
    canReadTerms ? suppliers.listTerms(id) : [],
  ])
  const supplier = describeSupplier(row, lookups)
  const canManage = hasPermission(actor, 'supplier.manage')

  // Bảng tổng hợp holds cost prices. null = not allowed, or SQL 0071 has not run.
  const sheetStore = new PriceSheetStore(client)
  const sheets = hasPermission(actor, 'group_tour.cost.read') ? await sheetStore.list({ supplierId: id }) : null
  const sheetHistory = sheets ? await sheetStore.history(sheets.map((s) => s.id)) : []
  // null = SQL 0072 has not run.
  const seatLinks = sheets?.some((s) => s.programs?.some((p) => !p.daily)) ? await sheetStore.tourLinks({ sheetIds: sheets.map((s) => s.id) }) : null
  const seatTours = seatLinks ? await sheetStore.supplierTours(id, vietnamToday()) : []

  const imports = sheets && hasPermission(actor, 'ai_import.run') ? {
    files: await listFileImports(client as never, id),
    links: seatLinks ?? [],
    tours: seatLinks && ['group_tour.cost.update', 'group_tour.manage'].every((p) => hasPermission(actor, p)) ? await sheetStore.datesTargets(id, vietnamToday()) : [],
  } : null

  // null = SQL 0084 has not run.
  const askSeats = await new SeatRequestStore(client).supplierAsks(id)

  const canDocs = SupplierDocService.canRead(actor)
  const docs = canDocs ? await service.list(actor, id) : []
  const hotels = SupplierDocService.canManage(actor) ? await docRepo.hotelOptions(supplier.websiteId) : []

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <Link href="/admin/nha-cung-cap" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Nhà cung cấp
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h1 className="font-display text-2xl font-bold text-foreground">
              <span className="mr-2 rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-lg text-blue-900">{supplier.code}</span>
              {supplier.shortName || supplier.fullName}
            </h1>
            <GroupTags keys={supplier.serviceTypes} categories={lookups.categories} />
          </div>
          {canManage && (
            <Link
              href={`/admin/nha-cung-cap?tt=tat-ca&sua=${supplier.id}`}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <Pencil className="h-4 w-4" /> Sửa thông tin
            </Link>
          )}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Hồ sơ làm việc nội bộ, không bao giờ hiện ra website.</p>
      </div>
      <SupplierWorkInfo
        supplier={supplier}
        contacts={contacts}
        terms={terms}
        categories={lookups.categories}
        today={vietnamToday()}
        ready={lookups.ready}
        canManage={canManage}
        canReadTerms={canReadTerms}
        canEditTerms={SupplierService.canEditTerms(actor)}
      />
      {askSeats !== null && <SupplierAskSeats supplierId={supplier.id} asks={askSeats} canManage={canManage} />}
      {sheets && (
        <SupplierPriceSheets
          supplierId={supplier.id}
          serviceTypes={supplier.serviceTypes}
          sheets={sheets}
          history={sheetHistory}
          categories={lookups.categories}
          today={vietnamToday()}
          canEdit={hasPermission(actor, 'group_tour.cost.update')}
          imports={imports}
        />
      )}
      {sheets && seatLinks && <TourSeatLinks supplierId={supplier.id} tours={seatTours} sheets={sheets} links={seatLinks} today={vietnamToday()} canEdit={hasPermission(actor, 'group_tour.cost.update')} />}
      {!canDocs ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Bạn xem được danh sách nhà cung cấp nhưng chưa được giao quyền xem hồ sơ tài liệu.</p>
      ) : docs === null ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          Hồ sơ nhà cung cấp chưa bật: cần chạy SQL 0054 trên database (chờ chủ dự án duyệt).
        </p>
      ) : (
        <SupplierProfile
          supplierId={supplier.id}
          licenseReady={lookups.ready}
          docs={docs}
          hotels={hotels}
          today={vietnamToday()}
          canManage={SupplierDocService.canManage(actor)}
          canReadLocked={SupplierDocService.canReadLocked(actor)}
        />
      )}
    </div>
  )
}
