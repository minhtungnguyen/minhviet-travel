import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Search, Trash2, X } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { MediaService } from '@/modules/media/application/media.service'
import { SupabaseMediaRepository } from '@/modules/media/infrastructure/media.repository'
import { SettingsService } from '@/modules/settings/application/settings.service'
import { SupabaseSettingsRepository } from '@/modules/settings/infrastructure/settings.repository'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { MediaUploadForm } from '@/components/admin/media-upload-form'
import { MediaFolderNav } from '@/components/admin/media-folder-nav'
import { MediaLibraryGrid } from '@/components/admin/media-library-grid'
import { findMediaUsages } from '@/modules/media/infrastructure/media-usage-finder'
import { paginationQuerySchema } from '@/shared/validation/pagination'
import { MEDIA_PAGE_SIZE, mediaPageHref, pageList, shownRange, totalPages } from '@/lib/media-library/pagination'
import type { MediaAsset } from '@/modules/media/domain/types'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/shared/supabase/database.types'

export const metadata: Metadata = { title: 'Media | Minh Việt Travel Admin' }

async function resolveAssetUrl(supabase: SupabaseClient<Database>, asset: MediaAsset): Promise<string | null> {
  if (asset.visibility === 'PUBLIC') {
    const { data } = supabase.storage.from('media-public').getPublicUrl(asset.storagePath)
    return data.publicUrl
  }
  const { data } = await supabase.storage.from('media-private').createSignedUrl(asset.storagePath, 3600)
  return data?.signedUrl ?? null
}

export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; folderId?: string; search?: string; view?: string }>
}) {
  const params = await searchParams
  const isTrash = params.view === 'trash'
  const folderId = isTrash ? undefined : params.folderId
  const actor = await resolveActor()
  if (!hasPermission(actor, 'media.asset.read')) {
    return <AdminUnauthorized />
  }

  const supabase = await getServerSupabaseClient()
  const mediaService = new MediaService(new SupabaseMediaRepository(supabase), supabase, recordAuditLog, findMediaUsages)
  const settingsService = new SettingsService(new SupabaseSettingsRepository(supabase), recordAuditLog)

  // Newest first, so a file uploaded a minute ago is on page 1.
  const query = paginationQuerySchema.parse({
    page: params.page,
    search: params.search?.trim() || undefined,
    pageSize: MEDIA_PAGE_SIZE,
    sort: 'created_at',
    order: 'desc',
  })
  const [result, folders, maxUploadSetting, trashCount] = await Promise.all([
    isTrash ? mediaService.listTrashedAssets(actor, undefined, query) : mediaService.listAssets(actor, undefined, query, folderId ?? null),
    mediaService.listFolders(actor, undefined),
    settingsService.getSetting('storage.max_upload_size_mb', { organizationId: actor.organizationId ?? undefined }),
    mediaService.countTrashedAssets(actor, undefined).catch(() => null),
  ])
  const canUpload = hasPermission(actor, 'media.asset.upload')
  const [urls, usageCounts] = await Promise.all([
    Promise.all(result.items.map((asset) => resolveAssetUrl(supabase, asset))),
    // "Đang dùng · n nơi" / "Chưa dùng" badges for this page, in one lookup.
    // Best effort: if it fails the badges are hidden; the delete dialog and
    // the server re-check on delete still protect photos in use.
    !isTrash && canUpload && result.items.length
      ? mediaService
          .getUsages(actor, result.items.map((a) => a.id))
          .then((u) => Object.fromEntries(Object.entries(u).map(([id, list]) => [id, list.length])))
          .catch(() => undefined)
      : Promise.resolve(undefined),
  ])
  const maxUploadSizeMb = typeof maxUploadSetting.resolved.value === 'number' ? maxUploadSetting.resolved.value : 20
  const pages = totalPages(result.total, result.pageSize)
  const range = shownRange(result.page, result.pageSize, result.total, result.items.length)
  const searchTerm = query.search
  const href = (page: number) => mediaPageHref({ page, folderId, search: searchTerm, view: isTrash ? 'trash' : undefined })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Media Library</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {searchTerm ? <>Tìm thấy {result.total} tệp khớp “{searchTerm}”</> : <>{result.total} tệp{isTrash ? ' trong Thùng rác' : ''}</>}
          {range && pages > 1 && (
            <>
              {' '}· Đang xem {range.from}–{range.to} (trang {result.page}/{pages})
            </>
          )}
          {isTrash ? ' · Mới xóa xếp trước.' : ' · Mới tải lên xếp trước.'}
        </p>
      </div>

      <nav aria-label="Thư viện hoặc Thùng rác" className="flex gap-1 border-b border-border text-sm">
        <Link
          href={mediaPageHref({})}
          aria-current={!isTrash ? 'page' : undefined}
          className={`-mb-px border-b-2 px-3 py-2 font-semibold ${!isTrash ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          Thư viện
        </Link>
        <Link
          href={mediaPageHref({ view: 'trash' })}
          aria-current={isTrash ? 'page' : undefined}
          className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 font-semibold ${isTrash ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          <Trash2 className="size-4" /> Thùng rác{trashCount !== null ? ` (${trashCount})` : ''}
        </Link>
      </nav>

      {isTrash ? (
        <p className="rounded-lg bg-secondary/50 px-3 py-2 text-sm text-muted-foreground">
          Ảnh trong Thùng rác không hiện trên website và trong bộ chọn ảnh. File gốc vẫn được giữ, bấm <strong>Khôi phục</strong> để dùng lại.
        </p>
      ) : (
        <MediaFolderNav folders={folders.filter((f) => !f.parentFolderId)} currentFolderId={params.folderId} canWrite={canUpload} />
      )}

      <form className="flex max-w-sm items-center gap-2">
        {isTrash && <input type="hidden" name="view" value="trash" />}
        {folderId && <input type="hidden" name="folderId" value={folderId} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            name="search"
            defaultValue={params.search}
            placeholder="Tìm theo tên tệp..."
            className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-sm"
          />
        </div>
        <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary/60">
          Tìm
        </button>
        {searchTerm && (
          <Link
            href={mediaPageHref({ folderId, view: isTrash ? 'trash' : undefined })}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-secondary/60"
          >
            <X className="size-4" /> Xóa tìm
          </Link>
        )}
      </form>

      {canUpload && !isTrash && <MediaUploadForm folderId={folderId} maxUploadSizeMb={maxUploadSizeMb} />}

      <MediaLibraryGrid
        key={`${isTrash ? 'trash' : 'lib'}-${result.page}-${searchTerm ?? ''}-${folderId ?? ''}`}
        assets={result.items}
        urls={urls}
        canEdit={canUpload}
        mode={isTrash ? 'trash' : 'library'}
        usageCounts={usageCounts}
        empty={
          <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
            {result.total > 0 ? (
              <>
                Trang này không có tệp. <Link href={href(1)} className="text-primary underline">Về trang 1</Link>
              </>
            ) : searchTerm ? (
              'Không có tệp nào khớp từ khóa.'
            ) : isTrash ? (
              'Thùng rác trống.'
            ) : (
              'Chưa có tệp nào.'
            )}
          </p>
        }
      />

      {pages > 1 && (
        <nav aria-label="Phân trang thư viện" className="flex flex-wrap items-center justify-center gap-1.5 pt-2 text-sm">
          {result.page > 1 ? (
            <Link href={href(result.page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 hover:bg-secondary/60">
              <ChevronLeft className="size-4" /> Trước
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-muted-foreground/50">
              <ChevronLeft className="size-4" /> Trước
            </span>
          )}
          {pageList(result.page, pages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="px-1.5 text-muted-foreground">
                …
              </span>
            ) : p === result.page ? (
              <span key={p} aria-current="page" className="min-w-9 rounded-lg bg-primary px-3 py-1.5 text-center font-semibold text-primary-foreground">
                {p}
              </span>
            ) : (
              <Link key={p} href={href(p)} className="min-w-9 rounded-lg border border-border px-3 py-1.5 text-center hover:bg-secondary/60">
                {p}
              </Link>
            ),
          )}
          {result.page < pages ? (
            <Link href={href(result.page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 hover:bg-secondary/60">
              Sau <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-muted-foreground/50">
              Sau <ChevronRight className="size-4" />
            </span>
          )}
        </nav>
      )}
    </div>
  )
}
