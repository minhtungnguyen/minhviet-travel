import type { SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import type { AuditLogger } from '@/modules/audit/domain/types'
import { DEAL_CATEGORY_SLUG } from '@/lib/deals/deal-config'
import { isMissingProgramsTable } from '@/lib/programs/program-table'
import { slugText } from '@/lib/admin-list/core'
import { TRASH_KINDS, toTrashRow, trashKind, type TrashKind, type TrashKindInfo, type TrashRow } from '@/lib/trash/kinds'

/** Newest first; older ones are still in the database, the screen says when it stops here. */
export const TRASH_LIMIT = 300

type DbError = { code?: string; message: string }
export type RestoreResult =
  | { ok: true; status: 'restored' | 'already_live'; info: TrashKindInfo; row: Record<string, unknown> }
  /** The address or name now belongs to another item: ask for a new one. */
  | { ok: false; status: 'taken'; label: string; value: string; suggestion: string }

/** Runs on the signed-in user's own client: the database checks every right again (RLS, guards). */
export class TrashService {
  constructor(
    private readonly db: SupabaseClient,
    private readonly audit: AuditLogger,
  ) {}

  static kindsFor(actor: ActorContext): TrashKindInfo[] {
    return TRASH_KINDS.filter((k) => hasPermission(actor, k.permission))
  }

  private async dealCategories(websiteId: string): Promise<string[]> {
    const { data, error } = await this.db.from('content_categories').select('id').eq('website_id', websiteId).ilike('slug', DEAL_CATEGORY_SLUG)
    if (error) throw new Error(error.message)
    return (data ?? []).map((r) => String(r.id))
  }

  /** Everything this person may restore, newest deletion first. `capped`: a kind has more than TRASH_LIMIT. */
  async list(actor: ActorContext, websiteId: string): Promise<{ rows: TrashRow[]; counts: Record<string, number>; capped: boolean }> {
    const kinds = TrashService.kindsFor(actor)
    const deals = kinds.some((k) => k.table === 'content_articles') ? await this.dealCategories(websiteId) : []
    const lists = await Promise.all(
      // Tin tức and Ưu đãi share a table: read it once.
      kinds.filter((k) => k.kind !== 'uu-dai').map(async (info) => {
        const { data, error, count } = await this.db
          .from(info.table)
          .select(`id, deleted_at, ${info.columns}`, { count: 'exact' })
          .eq('website_id', websiteId)
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false })
          .limit(TRASH_LIMIT)
        // Before SQL 0078 / 0080 there is no such table, so nothing of it in the trash.
        if (error && (info.kind === 'tour-doan' || info.kind === 'tour-hoc-sinh') && isMissingProgramsTable(error)) return { rows: [], capped: false }
        if (error) throw new Error(error.message)
        const raw = (data ?? []) as unknown as Record<string, unknown>[]
        const rows = raw.map((r) => toTrashRow(info.kind === 'tin-tuc' && deals.includes(String(r.primary_category_id)) ? trashKind('uu-dai')! : info, r))
        return { rows, capped: (count ?? raw.length) > raw.length }
      }),
    )
    const rows = lists.flatMap((l) => l.rows).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
    const counts: Record<string, number> = {}
    for (const row of rows) counts[row.kind] = (counts[row.kind] ?? 0) + 1
    return { rows, counts, capped: lists.some((l) => l.capped) }
  }

  /** Brings one item back, not live. `newValue`: another address or name, when the old one is taken. */
  async restore(actor: ActorContext, kind: TrashKind, id: string, newValue: string | null, requestId: string): Promise<RestoreResult> {
    const info = trashKind(kind)
    if (!info) throw AppError.validation('Loại mục không đúng.')
    requirePermission(actor, info.permission)
    const { data, error } = await this.db.from(info.table).select(`id, website_id, deleted_at, ${info.columns}`).eq('id', id).maybeSingle()
    if (error) throw new Error(error.message)
    const row = data as unknown as Record<string, unknown> | null
    if (!row) throw AppError.validation('Mục này không còn trong hệ thống.')
    const websiteId = String(row.website_id)
    requireWebsiteAccess(actor, { id: websiteId, organizationId: await resolveWebsiteOrganizationId(this.db as unknown as SupabaseClientLike, websiteId) })
    // A second click, or someone else was faster: nothing to do, and nothing live is touched.
    if (!row.deleted_at) return { ok: true, status: 'already_live', info, row }
    if (info.livePermission && info.liveStatuses?.includes(String(row.status)) && !hasPermission(actor, info.livePermission)) {
      throw AppError.forbidden('Mục này từng hiển thị trên web: cần người có quyền đăng khôi phục.')
    }

    const change: Record<string, unknown> = { ...info.restored, deleted_at: null, [info.deletedBy]: actor.userId }
    if (info.unique && newValue?.trim()) {
      const wanted = info.unique.column === 'slug' ? slugText(newValue) : newValue.trim().slice(0, 120)
      if (!wanted) throw AppError.validation(`${info.unique.label} mới chưa đúng.`)
      change[info.unique.column] = wanted
    }
    const saved = await this.db.from(info.table).update(change).eq('id', id).not('deleted_at', 'is', null).select('id')
    if (saved.error) return this.refused(info, row, change, saved.error)
    // RLS hides rows instead of raising: no row back = not allowed, or restored a moment ago.
    if (!saved.data?.length) throw AppError.forbidden('Chưa khôi phục được. Tải lại trang rồi thử lại; nếu vẫn vậy, bạn chưa có quyền với mục này.')
    await this.audit({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: info.audit.action,
      entityType: info.audit.entityType,
      entityId: id,
      requestId,
      source: 'admin-ui',
    })
    return { ok: true, status: 'restored', info, row }
  }

  private refused(info: TrashKindInfo, row: Record<string, unknown>, change: Record<string, unknown>, error: DbError): RestoreResult {
    if (error.code === '42501') throw AppError.forbidden('Bạn chưa có quyền khôi phục mục này.')
    if (error.code !== '23505') throw new Error(error.message)
    // A tour can also clash on its code, which only the other tour can give up.
    if (!info.unique || /_code_/.test(error.message)) {
      const code = String(row.internal_code || row.code || '')
      throw AppError.conflict(`Mã ${code} đang được tour khác dùng. Đổi hoặc xóa mã ở tour kia rồi khôi phục lại.`)
    }
    const { column, label } = info.unique
    const value = String(change[column] ?? row[column] ?? '')
    return { ok: false, status: 'taken', label, value, suggestion: column === 'slug' ? `${value}-2` : `${value} (2)` }
  }
}
