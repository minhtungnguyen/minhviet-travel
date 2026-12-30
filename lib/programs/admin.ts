import 'server-only'
import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { missingPrograms, movePositions } from '@/lib/programs/ops'
import { isMissingProgramsTable, PROGRAM_ADMIN_COLUMNS, type ProgramRecord, type ProgramTable } from '@/lib/programs/program-table'
import type { ProgramActionResult } from '@/lib/programs/action-result'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'

/** Session client: row-level security decides what this person may read or change. */
export async function programsClient() {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

type Actor = Awaited<ReturnType<typeof resolveActor>>
type Permission = 'cms.page.update' | 'cms.page.publish'

const STALE = 'Người khác vừa sửa chương trình này. Tải lại trang để lấy bản mới rồi sửa tiếp.'
const MISSING = 'Chương trình này không còn trong danh sách. Tải lại trang giúp nhé.'

/**
 * Everything the Admin screen of one kind of programme does: list, save a
 * draft, publish one, hide, move, trash. Tour thiết kế riêng and Tour học
 * sinh each pass their own table, rules and words; their `actions.ts` only
 * names these for the browser.
 */
export function programAdmin<P extends { slug: string; title: string }, C extends { title: string }>(config: {
  store: ProgramTable<P, C>
  /** Whole programme as the form sends it. */
  schema: z.ZodType<P>
  adminPath: string
  /** "SQL 0078": shown while the table does not exist. */
  missingSql: string
  loadFirst: string
  /** audit_logs entity type. */
  auditType: string
  /** Public pages are cached: the next visitor gets the new data. */
  refreshWebsite: () => void
  /** What visitors see while the table is empty: copied in live on the first load. */
  onWebNow: () => Promise<P[]>
  /** Programmes that ship with the code. */
  builtIn: P[]
  flags: (program: P) => { visible: boolean; featured: boolean }
  /** Order is kept inside each group (cấp học). */
  group?: (program: P) => string
}) {
  const { store } = config

  function words(error: { code?: string; message?: string }): string {
    if (isMissingProgramsTable(error)) return `Máy chủ chưa chạy ${config.missingSql} (bảng chương trình mẫu). Báo người quản trị.`
    if (error.code === '23505') return 'Địa chỉ trang vừa bị trùng. Bấm lưu lại lần nữa.'
    return error.message ?? 'Có lỗi xảy ra.'
  }

  async function run(permission: Permission, work: (actor: Actor) => Promise<ProgramActionResult>): Promise<ProgramActionResult> {
    try {
      const actor = await resolveActor()
      if (!hasPermission(actor, permission)) {
        return { ok: false, message: permission === 'cms.page.publish' ? 'Bạn chưa có quyền đưa chương trình lên web. Nhờ người có quyền đăng.' : 'Bạn không có quyền sửa chương trình tour.' }
      }
      const result = await work(actor)
      if (result.ok) revalidatePath(config.adminPath, 'layout')
      return result
    } catch (error) {
      return { ok: false, message: words((error ?? {}) as { code?: string; message?: string }) }
    }
  }

  const audit = (actor: Actor, action: string, id: string, reason?: string) =>
    recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action: `${config.auditType}.${action}`,
      entityType: config.auditType,
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
      reason,
    })

  /** `ready: false` = the SQL has not been run on this database yet. */
  async function load(): Promise<{ ready: boolean; programs: ProgramRecord<P>[] }> {
    try {
      const rows = await store.readRows(await programsClient(), cmsWebsiteId(), PROGRAM_ADMIN_COLUMNS)
      return { ready: true, programs: rows.map(store.mapAdmin).filter((p): p is ProgramRecord<P> => p !== null) }
    } catch (error) {
      if (isMissingProgramsTable(error as { code?: string })) return { ready: false, programs: [] }
      throw new Error((error as { message?: string })?.message ?? 'Không đọc được danh sách chương trình.')
    }
  }

  /** How many built-in programmes were added to the code after this table was filled. */
  async function countMissingBuiltIns(): Promise<number> {
    const { data, error } = await (await programsClient()).from(store.table).select('slug').eq('website_id', cmsWebsiteId())
    return error || !data ? 0 : missingPrograms(config.builtIn, data.map((r) => String(r.slug))).length
  }

  /**
   * Saves the draft; the website does not change. `id` null = a new programme,
   * its address is made from the title. `version` = the draft_version the form
   * was opened with.
   */
  function save(id: string | null, value: unknown, clientName: string, version: number): Promise<ProgramActionResult> {
    return run('cms.page.update', async (actor) => {
      const parsed = config.schema.safeParse({ ...(value as Record<string, unknown>), slug: 'tam' })
      if (!parsed.success) {
        return { ok: false, message: 'Có ô chưa hợp lệ, xem các dòng báo đỏ.', errors: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }
      }
      const fields = { draft: store.contentOf(parsed.data), client_name: String(clientName ?? '').trim().slice(0, 200) || null }
      if (!id) {
        const created = await store.createDraft(await programsClient(), cmsWebsiteId(), { content: fields.draft, clientName: fields.client_name ?? '' })
        if (!created) return { ok: false, message: config.loadFirst }
        await audit(actor, 'created', created.id, parsed.data.title)
        return { ok: true, message: 'Đã lưu nháp. Khách chưa thấy cho tới khi bấm "Đăng".', ...created, version: 1 }
      }
      const { data, error } = await (await programsClient()).from(store.table).update(fields).eq('id', id).eq('draft_version', version).is('deleted_at', null).select('draft_version')
      if (error) throw error
      if (!data?.length) return { ok: false, message: STALE }
      await audit(actor, 'draft_saved', id, parsed.data.title)
      return { ok: true, message: 'Đã lưu nháp. Khách vẫn thấy bản cũ cho tới khi bấm "Đăng".', id, version: Number(data[0].draft_version) }
    })
  }

  /**
   * Copies in the programmes the table does not have yet. Empty table (first
   * run after the SQL): everything on the web now, live, because visitors
   * already see it. Later: only the missing built-ins, as drafts at the end of
   * the list. Rows in the trash count as present, so nothing deleted in Admin
   * comes back.
   */
  function loadBuiltIns(): Promise<ProgramActionResult> {
    return run('cms.page.publish', async (actor) => {
      const { data, error: readError } = await (await programsClient()).from(store.table).select('slug, position').eq('website_id', cmsWebsiteId())
      if (readError) throw readError
      const rows = (data ?? []) as { slug: string; position: number }[]
      const first = rows.length === 0
      const missing = first ? await config.onWebNow() : missingPrograms(config.builtIn, rows.map((r) => r.slug))
      if (missing.length === 0) return { ok: false, message: 'Bảng đã có đủ chương trình, không nạp lại. Tải lại trang giúp nhé.' }
      const last = Math.max(0, ...rows.map((r) => r.position))
      const { error } = await (await programsClient()).from(store.table).insert(
        missing.map((p, i) => {
          const content = store.contentOf(p)
          const common = { website_id: cmsWebsiteId(), slug: p.slug, position: last + i + 1, draft: content }
          const { visible, featured } = config.flags(p)
          return first ? { ...common, is_visible: visible, is_featured: featured, content } : common
        }),
      )
      if (error) throw error
      config.refreshWebsite()
      await audit(actor, 'built_in_loaded', cmsWebsiteId(), `${missing.length} chương trình`)
      return {
        ok: true,
        message: first ? `Đã nạp ${missing.length} chương trình. Khách không thấy gì khác.` : `Đã nạp ${missing.length} chương trình dạng nháp ở cuối danh sách. Xem lại rồi bấm "Đăng" từng chương trình.`,
      }
    })
  }

  /** Puts the saved draft of ONE programme on the website. `version` = the draft the person is looking at. */
  function publish(id: string, version: number): Promise<ProgramActionResult> {
    return run('cms.page.publish', async (actor) => {
      const { data: row, error: readError } = await (await programsClient()).from(store.table).select(PROGRAM_ADMIN_COLUMNS).eq('id', id).is('deleted_at', null).maybeSingle()
      if (readError) throw readError
      const program = row ? store.mapAdmin(row as unknown as Record<string, unknown>) : null
      if (!program) return { ok: false, message: MISSING }
      if (program.version !== version) return { ok: false, message: STALE }
      const { data, error } = await (await programsClient()).from(store.table)
        .update({ content: store.contentOf(program.draft), is_visible: true })
        .eq('id', id)
        .eq('draft_version', version)
        .select('id')
      if (error) throw error
      if (!data?.length) return { ok: false, message: STALE }
      config.refreshWebsite()
      await audit(actor, 'published', id, program.draft.title)
      return { ok: true, message: 'Đã đăng. Khách thấy bản mới ngay.', id, version }
    })
  }

  async function patch(actor: Actor, id: string, fields: Record<string, unknown>, action: string, message: string): Promise<ProgramActionResult> {
    const { data, error } = await (await programsClient()).from(store.table).update(fields).eq('id', id).is('deleted_at', null).select('id')
    if (error) throw error
    if (!data?.length) return { ok: false, message: MISSING }
    config.refreshWebsite()
    await audit(actor, action, id)
    return { ok: true, message }
  }

  /** Hides the programme, or shows its published version again (a draft change stays a draft). */
  const setVisible = (id: string, visible: boolean) =>
    run('cms.page.publish', (actor) => patch(actor, id, { is_visible: visible === true }, visible ? 'shown' : 'hidden', visible ? 'Đã hiện lại trên web.' : 'Đã ẩn khỏi web.'))

  const pin = (id: string, pinned: boolean) =>
    run('cms.page.update', (actor) => patch(actor, id, { is_featured: pinned === true }, pinned ? 'pinned' : 'unpinned', pinned ? 'Đã ghim.' : 'Đã bỏ ghim.'))

  function move(id: string, step: -1 | 1): Promise<ProgramActionResult> {
    return run('cms.page.update', async (actor) => {
      const { programs } = await load()
      const rows = programs.map((p) => ({ id: p.id, position: p.position, group: config.group?.(p.draft) }))
      for (const change of movePositions(rows, id, step === -1 ? -1 : 1)) {
        const { error } = await (await programsClient()).from(store.table).update({ position: change.position }).eq('id', change.id)
        if (error) throw error
      }
      config.refreshWebsite()
      await audit(actor, 'moved', id)
      return { ok: true, message: 'Đã đổi thứ tự.' }
    })
  }

  /** Moves to the shared trash and off the website. One that is live also needs the publish right (database guard). */
  const remove = (id: string) =>
    run('cms.page.update', (actor) => patch(actor, id, { deleted_at: new Date().toISOString(), is_visible: false }, 'deleted', 'Đã chuyển vào Thùng rác.'))

  return { load, countMissingBuiltIns, save, loadBuiltIns, publish, setVisible, pin, move, remove }
}
