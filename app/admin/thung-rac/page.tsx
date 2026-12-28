import type { Metadata } from 'next'
import Link from 'next/link'
import { ImageIcon } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { listStaffNames } from '@/app/admin/chia-se/load'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ListPager } from '@/components/admin/list/list-pager'
import { ListToolbar } from '@/components/admin/list/list-toolbar'
import { TrashTable } from '@/components/admin/trash/trash-table'
import { firstParam, matchesWords, pageOf, pageParam, pickParam, type RawParams } from '@/lib/admin-list/core'
import { MEDIA_TRASH_PATH, TRASH_PATH, trashKind, type TrashKind } from '@/lib/trash/kinds'
import { TRASH_LIMIT, TrashService } from '@/lib/trash/service'

export const metadata: Metadata = { title: 'Thùng rác | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/** Admin → Thùng rác: everything deleted from the lists, with a restore button. Nothing is erased for good here. */
export default async function AdminTrashPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const params = await searchParams
  const actor = await resolveActor()
  const kinds = TrashService.kindsFor(actor)
  const canMedia = hasPermission(actor, 'media.asset.read')
  if (kinds.length === 0) return <AdminUnauthorized />

  const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const { rows, counts, capped } = await new TrashService(client, recordAuditLog).list(actor, cmsWebsiteId())
  const kind = pickParam<TrashKind>(firstParam(params.loai), kinds.map((k) => k.kind))
  const q = firstParam(params.q).slice(0, 100)
  const found = rows.filter((r) => (!kind || r.kind === kind) && matchesWords([r.title, r.detail], q))
  const paged = pageOf(found, pageParam(params.trang))
  const names = await listStaffNames(paged.rows.map((r) => r.deletedBy ?? ''))
  const query = { loai: kind, q: q || undefined }

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Thùng rác</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Những mục đã xóa khỏi danh sách và website. Khôi phục xong, mục trở lại ở dạng nháp hoặc đang tắt để anh chị xem lại trước khi cho hiện. Hệ thống chưa xóa vĩnh viễn mục nào.
          </p>
        </div>
        {canMedia && (
          <Link href={MEDIA_TRASH_PATH} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-secondary">
            <ImageIcon className="size-4" /> Thùng rác ảnh
          </Link>
        )}
      </div>

      <ListToolbar
        basePath={TRASH_PATH}
        query={query}
        placeholder="Tìm tên mục đã xóa"
        sheetTitle="Lọc thùng rác"
        selects={[
          {
            param: 'loai',
            label: 'Loại',
            allLabel: `Mọi loại (${rows.length})`,
            options: kinds.map((k) => ({ value: k.kind, label: `${k.label} (${counts[k.kind] ?? 0})` })),
            pills: true,
          },
        ]}
      />
      {capped && <p className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">Mỗi loại chỉ hiện {TRASH_LIMIT} mục xóa gần nhất. Các mục cũ hơn vẫn còn trong hệ thống.</p>}

      <TrashTable
        rows={paged.rows.map((r) => ({ ...r, kindLabel: trashKind(r.kind)!.label, noun: trashKind(r.kind)!.noun, by: r.deletedBy ? (r.deletedBy === actor.userId ? 'Bạn' : (names[r.deletedBy] ?? 'Nhân viên khác')) : 'Không rõ' }))}
        empty={rows.length === 0 ? 'Thùng rác đang trống.' : 'Không có mục nào khớp bộ lọc.'}
      />
      <ListPager basePath={TRASH_PATH} query={query} page={paged.page} pages={paged.pages} total={paged.total} noun="mục" />
    </div>
  )
}
