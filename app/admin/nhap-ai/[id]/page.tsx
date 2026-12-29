import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { AiImportReview, type ReviewTour } from '@/components/admin/ai-import/ai-import-review'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { breakerState, budgetState, failStaleJobs, getJob, pickupCatalogueRef } from '@/lib/ai-import/jobs'
import { aiErrorLabel, canRetryAfter } from '@/lib/ai-import/errors'
import { importTourSchema } from '@/lib/group-tours/import-format'
import { bestMatch, compareWithExisting } from '@/lib/ai-import/group-tours/compare'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import { loadAiImportPipelineView } from '@/lib/pipelines/load-views'
import { listEvents, listItems } from '@/lib/ai-import/items'
import { tourGate } from '@/lib/ai-import/group-tours/decide'
import { vietnamToday } from '@/lib/ai-import/job-model'
import { compareFields, hotelLikeOf } from '@/lib/ai-import/hotels/fields'
import type { HotelReviewItem } from '@/components/admin/ai-import/hotel-import-review'
import { loadHotelSupplierPicks, loadShowroomAdmin } from '@/app/admin/showroom/load'
import type { ShowroomArea, ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import { isProgramProduct, PROGRAM_KINDS, programChecksOf } from '@/lib/ai-import/program-kinds'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'

export const metadata: Metadata = { title: 'Duyệt bản nháp AI | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AiImportJobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await resolveActor()
  const canRun = hasPermission(actor, 'ai_import.run')
  const canApprove = hasPermission(actor, 'ai_import.approve')
  if (!canRun && !canApprove) return <AdminUnauthorized />
  const { id } = await params
  const query = await searchParams
  const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
  let job = await getJob(client, id)
  if (!job) notFound()
  if (job.status === 'processing') {
    await failStaleJobs()
    job = (await getJob(client, id)) ?? job
  }

  const [breaker, budget] = await Promise.all([breakerState(), budgetState()])
  const canRetryNow = canRetryAfter({ breakerOpen: breaker.open, budgetExhausted: budget.exhausted })
  const pausedBy = breaker.error ? aiErrorLabel(breaker.error).replace(/^./, (c) => c.toLowerCase()) : 'lỗi cấu hình'
  const pausedReason = breaker.open
    ? canApprove
      ? `hệ thống đang tạm dừng do ${pausedBy}. Xử lý xong thì bấm "Kiểm tra kết nối" ở trang Nhập bằng AI.`
      : `hệ thống đang tạm dừng do ${pausedBy}. Nút "Chạy lại" sẽ hiện khi hệ thống bật lại.`
    : budget.exhausted
      ? 'đã dùng hết hạn mức AI tháng này.'
      : undefined

  let existing: GroupTour[] = []
  if (job.productType === 'group_tour' && hasPermission(actor, 'group_tour.read')) {
    const { service, websiteId } = await loadGroupTourAdmin()
    if (websiteId) existing = await service.listForAdmin(actor, websiteId).catch(() => [])
  }

  // AI Import R2: one decision per tour + step log (empty / not ready before migration 0051).
  const r2 = await listItems(client, id).catch(() => ({ ready: false, items: [] }))
  const events = r2.ready ? await listEvents(client, id) : []
  const names: Record<string, string> = {}
  const actorIds = [...new Set(events.map((e) => e.actorId).filter(Boolean))]
  if (actorIds.length) {
    const { data } = await client.from('user_profiles').select('id, display_name').in('id', actorIds)
    for (const row of (data ?? []) as { id: string; display_name: string | null }[]) if (row.display_name) names[row.id] = row.display_name
  }
  const today = vietnamToday()

  const tours: ReviewTour[] = (job.checks?.rawTours ?? []).map((raw, index) => {
    const parsed = importTourSchema.safeParse(raw)
    const draft = parsed.success ? parsed.data : null
    const chosenId = query[`so-voi-${index}`]
    const autoId = job.checks?.matches.find((m) => m.index === index)?.existing?.id
    const target = chosenId
      ? existing.find((t) => t.id === chosenId) ?? null
      : (autoId ? existing.find((t) => t.id === autoId) : null) ?? (draft ? bestMatch(draft, existing) : null)
    return {
      index,
      raw,
      draft,
      source: (job.reviewedExtraction ?? job.extraction)?.tours[index] ?? null,
      compareWith: target ? { id: target.id, name: target.name, status: target.status } : null,
      comparison: draft && target ? compareWithExisting(draft, target) : null,
      gate: tourGate({ index, flags: job.checks?.flags ?? [], acknowledged: job.options.acknowledged, tour: draft, match: job.checks?.matches.find((m) => m.index === index)?.existing ?? null, today }),
      item: r2.items.find((i) => i.index === index) ?? null,
    }
  })

  // The job was read through the session client (RLS), so its step history may be shown.
  const pipeline = await loadAiImportPipelineView(actor, job)

  const pickupAreas = job.productType !== 'group_tour' ? [] : ((await pickupCatalogueRef(cmsWebsiteId()))?.areas.map((a) => a.name) ?? [])

  // Khách sạn & Resort (migration 0055).
  let hotel: Parameters<typeof AiImportReview>[0]['hotel']
  if (job.productType === 'hotel' && job.hotelChecks) {
    let hotels: ShowroomItem[] = []
    let areas: ShowroomArea[] = []
    if (hasPermission(actor, 'showroom.read')) {
      const { service } = await loadShowroomAdmin()
      ;({ items: hotels, areas } = await service.listForAdmin(actor, cmsWebsiteId(), 'HOTEL').catch(() => ({ items: [] as ShowroomItem[], areas: [] as ShowroomArea[] })))
    }
    const picks = await loadHotelSupplierPicks(actor, cmsWebsiteId())
    const extraction = job.hotelReviewed ?? job.hotelExtraction
    // Column check: the hotel link of a decision exists only after SQL 0055.
    const probe = await client.from('ai_import_items').select('target_showroom_item_id').limit(1)
    const items: HotelReviewItem[] = job.hotelChecks.rawItems.map((raw, index) => {
      const chosen = query[`so-voi-${index}`]
      const targetId = chosen === 'moi' ? null : chosen || raw.match?.id || null
      const targetItem = targetId ? hotels.find((h) => h.id === targetId) ?? null : null
      return {
        index,
        raw,
        ai: extraction?.hotels[index] ?? null,
        target: targetItem ? { id: targetItem.id, name: targetItem.name, status: targetItem.status } : null,
        compareNew: compareFields(raw.draft, null),
        compareTarget: targetItem ? compareFields(raw.draft, hotelLikeOf(targetItem)) : null,
        item: r2.items.find((i) => i.index === index) ?? null,
      }
    })
    hotel = {
      items,
      hotelOptions: hotels.map((h) => ({ id: h.id, name: h.name, status: h.status, hasSupplier: Boolean(h.supplierId) })),
      areas: areas.map((a) => ({ id: a.id, name: a.name, region: a.region })),
      suppliers: picks.suppliers.filter((s) => s.status !== 'INACTIVE').map((s) => ({ id: s.id, code: s.code, name: s.name })),
      rights: {
        editable: canApprove && job.status === 'ready',
        ready: r2.ready && !probe.error,
        blockedSelf: job.createdBy === actor.userId && !hasPermission(actor, 'ai_import.self_approve'),
        canWriteHotel: hasPermission(actor, 'showroom.manage'),
        canEditLive: hasPermission(actor, 'showroom.publish'),
        canPickSupplier: picks.canPickSupplier,
        canCreateSupplier: hasPermission(actor, 'supplier.manage'),
      },
    }
  }

  // Tour thiết kế riêng (migration 0079), Tour học sinh (migration 0081).
  let program: Parameters<typeof AiImportReview>[0]['program']
  if (isProgramProduct(job.productType) && programChecksOf(job)) {
    const probe = await client.from('ai_import_items').select(PROGRAM_KINDS[job.productType].targetColumn).limit(1)
    program = {
      items: r2.items,
      levels: job.productType === 'student_tour' ? (await getCmsPageContent('tour-hoc-sinh-sinh-vien')).levels.items.filter((l) => l.enabled).map((l) => ({ id: l.id, label: l.name })) : undefined,
      rights: {
        editable: canApprove && job.status === 'ready',
        ready: r2.ready && !probe.error,
        blockedSelf: job.createdBy === actor.userId && !hasPermission(actor, 'ai_import.self_approve'),
        canCreate: hasPermission(actor, 'cms.page.update'),
        canRetry: canRetryNow,
      },
    }
  }

  return (
    <AiImportReview
      pipeline={pipeline}
      job={job}
      tours={tours}
      existingOptions={existing.map((t) => ({ id: t.id, name: `${t.name} (${t.durationDays}N${t.durationNights}Đ${t.status === 'DRAFT' ? ', nháp' : ''})`, market: t.market }))}
      canApprove={canApprove}
      canRun={canRun}
      isOwnJob={job.createdBy === actor.userId}
      canRetryNow={canRetryNow}
      pausedReason={pausedReason}
      r2Ready={r2.ready}
      canPublishNow={hasPermission(actor, 'ai_import.accept_incomplete') && hasPermission(actor, 'group_tour.publish')}
      canSelfApprove={hasPermission(actor, 'ai_import.self_approve')}
      events={events}
      names={names}
      hotel={hotel}
      program={program}
      pickupAreas={pickupAreas}
    />
  )
}
