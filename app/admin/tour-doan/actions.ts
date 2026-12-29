'use server'

import { revalidatePath } from 'next/cache'
import { loadProgramAdmin, programsClient } from '@/app/admin/tour-doan/load'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'
import { movePositions, uniqueSlug } from '@/lib/custom-tour/program-ops'
import { contentOf, isMissingProgramsTable, mapAdminProgram, PROGRAM_ADMIN_COLUMNS, PROGRAMS_TABLE } from '@/lib/custom-tour/programs-store'
import { programSchema, SAMPLE_PROGRAMS_PATH } from '@/lib/custom-tour/sample-programs-content'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { expirePublicData } from '@/shared/cache/public-data'
import { newRequestId } from '@/shared/http/request-id'

export type ProgramActionResult =
  | { ok: true; message: string; id?: string; slug?: string; version?: number }
  | { ok: false; message: string; errors?: { path: string; message: string }[] }

type Actor = Awaited<ReturnType<typeof resolveActor>>
type Permission = 'cms.page.update' | 'cms.page.publish'

const STALE = 'Người khác vừa sửa chương trình này. Tải lại trang để lấy bản mới rồi sửa tiếp.'
const MISSING = 'Chương trình này không còn trong danh sách. Tải lại trang giúp nhé.'

function words(error: { code?: string; message?: string }): string {
  if (isMissingProgramsTable(error)) return 'Máy chủ chưa chạy SQL 0078 (bảng chương trình mẫu). Báo người quản trị.'
  if (error.code === '23505') return 'Địa chỉ trang vừa bị trùng. Bấm lưu lại lần nữa.'
  return error.message ?? 'Có lỗi xảy ra.'
}

/** Public pages are cached: the next visitor gets the new data. */
function refreshWebsite() {
  expirePublicData('custom-tours')
  revalidatePath(SAMPLE_PROGRAMS_PATH, 'layout')
  revalidatePath('/tour-thiet-ke')
  revalidatePath('/sitemap.xml')
}

async function run(permission: Permission, work: (actor: Actor) => Promise<ProgramActionResult>): Promise<ProgramActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, permission)) {
      return { ok: false, message: permission === 'cms.page.publish' ? 'Bạn chưa có quyền đưa chương trình lên web. Nhờ người có quyền đăng.' : 'Bạn không có quyền sửa chương trình tour.' }
    }
    const result = await work(actor)
    if (result.ok) revalidatePath('/admin/tour-doan', 'layout')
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
    action: `custom_tour_program.${action}`,
    entityType: 'custom_tour_program',
    entityId: id,
    requestId: newRequestId(),
    source: 'admin-ui',
    reason,
  })

/**
 * Saves the draft; the website does not change. `id` null = a new programme,
 * its address is made from the title. `version` = the draft_version the form
 * was opened with.
 */
export async function saveProgramAction(id: string | null, value: unknown, clientName: string, version: number): Promise<ProgramActionResult> {
  return run('cms.page.update', async (actor) => {
    const parsed = programSchema.safeParse({ ...(value as Record<string, unknown>), slug: 'tam' })
    if (!parsed.success) {
      return { ok: false, message: 'Có ô chưa hợp lệ, xem các dòng báo đỏ.', errors: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }
    }
    const client = await programsClient()
    const fields = { draft: contentOf(parsed.data), client_name: String(clientName ?? '').trim().slice(0, 200) || null }
    if (!id) {
      const { data: taken, error: listError } = await client.from(PROGRAMS_TABLE).select('slug, position').eq('website_id', cmsWebsiteId()).is('deleted_at', null)
      if (listError) throw listError
      const rows = (taken ?? []) as { slug: string; position: number }[]
      if (rows.length === 0) return { ok: false, message: 'Hãy bấm "Nạp chương trình có sẵn" ở trang danh sách trước, rồi mới thêm chương trình mới.' }
      const slug = uniqueSlug(parsed.data.title, rows.map((r) => r.slug))
      const { data, error } = await client
        .from(PROGRAMS_TABLE)
        .insert({ ...fields, website_id: cmsWebsiteId(), slug, position: Math.max(0, ...rows.map((r) => r.position)) + 1 })
        .select('id')
        .single()
      if (error) throw error
      await audit(actor, 'created', String(data.id), parsed.data.title)
      return { ok: true, message: 'Đã lưu nháp. Khách chưa thấy cho tới khi bấm "Đăng".', id: String(data.id), slug, version: 1 }
    }
    const { data, error } = await client.from(PROGRAMS_TABLE).update(fields).eq('id', id).eq('draft_version', version).is('deleted_at', null).select('draft_version')
    if (error) throw error
    if (!data?.length) return { ok: false, message: STALE }
    await audit(actor, 'draft_saved', id, parsed.data.title)
    return { ok: true, message: 'Đã lưu nháp. Khách vẫn thấy bản cũ cho tới khi bấm "Đăng".', id, version: Number(data[0].draft_version) }
  })
}

/**
 * First run after SQL 0078: moves the built-in list (what visitors see until
 * then) into the empty table, in one statement. Refuses once any row exists,
 * deleted ones included, so it can never undo work done in Admin.
 */
export async function loadBuiltInProgramsAction(): Promise<ProgramActionResult> {
  return run('cms.page.publish', async (actor) => {
    const client = await programsClient()
    const { data: existing, error: readError } = await client.from(PROGRAMS_TABLE).select('id').eq('website_id', cmsWebsiteId())
    if (readError) throw readError
    if (existing?.length) return { ok: false, message: 'Bảng đã có chương trình, không nạp lại. Tải lại trang giúp nhé.' }
    const { error } = await client.from(PROGRAMS_TABLE).insert(
      sampleProgramsSeed.map((p, i) => {
        const content = contentOf(p)
        return { website_id: cmsWebsiteId(), slug: p.slug, position: i + 1, is_visible: p.show, is_featured: p.featured, content, draft: content }
      }),
    )
    if (error) throw error
    refreshWebsite()
    await audit(actor, 'built_in_loaded', cmsWebsiteId(), `${sampleProgramsSeed.length} chương trình`)
    return { ok: true, message: `Đã nạp ${sampleProgramsSeed.length} chương trình. Khách không thấy gì khác.` }
  })
}

/** Puts the saved draft of ONE programme on the website. `version` = the draft the person is looking at. */
export async function publishProgramAction(id: string, version: number): Promise<ProgramActionResult> {
  return run('cms.page.publish', async (actor) => {
    const client = await programsClient()
    const { data: row, error: readError } = await client.from(PROGRAMS_TABLE).select(PROGRAM_ADMIN_COLUMNS).eq('id', id).is('deleted_at', null).maybeSingle()
    if (readError) throw readError
    const program = row ? mapAdminProgram(row as unknown as Record<string, unknown>) : null
    if (!program) return { ok: false, message: MISSING }
    if (program.version !== version) return { ok: false, message: STALE }
    const { data, error } = await client
      .from(PROGRAMS_TABLE)
      .update({ content: contentOf(program.draft), is_visible: true })
      .eq('id', id)
      .eq('draft_version', version)
      .select('id')
    if (error) throw error
    if (!data?.length) return { ok: false, message: STALE }
    refreshWebsite()
    await audit(actor, 'published', id, program.draft.title)
    return { ok: true, message: 'Đã đăng. Khách thấy bản mới ngay.', id, version }
  })
}

async function patch(actor: Actor, id: string, fields: Record<string, unknown>, action: string, message: string): Promise<ProgramActionResult> {
  const { data, error } = await (await programsClient()).from(PROGRAMS_TABLE).update(fields).eq('id', id).is('deleted_at', null).select('id')
  if (error) throw error
  if (!data?.length) return { ok: false, message: MISSING }
  refreshWebsite()
  await audit(actor, action, id)
  return { ok: true, message }
}

/** Hides the programme, or shows its published version again (a draft change stays a draft). */
export async function setProgramVisibleAction(id: string, visible: boolean): Promise<ProgramActionResult> {
  return run('cms.page.publish', (actor) => patch(actor, id, { is_visible: visible === true }, visible ? 'shown' : 'hidden', visible ? 'Đã hiện lại trên web.' : 'Đã ẩn khỏi web.'))
}

export async function pinProgramAction(id: string, pinned: boolean): Promise<ProgramActionResult> {
  return run('cms.page.update', (actor) => patch(actor, id, { is_featured: pinned === true }, pinned ? 'pinned' : 'unpinned', pinned ? 'Đã ghim.' : 'Đã bỏ ghim.'))
}

export async function moveProgramAction(id: string, step: -1 | 1): Promise<ProgramActionResult> {
  return run('cms.page.update', async (actor) => {
    const { programs } = await loadProgramAdmin()
    const client = await programsClient()
    for (const change of movePositions(programs, id, step === -1 ? -1 : 1)) {
      const { error } = await client.from(PROGRAMS_TABLE).update({ position: change.position }).eq('id', change.id)
      if (error) throw error
    }
    refreshWebsite()
    await audit(actor, 'moved', id)
    return { ok: true, message: 'Đã đổi thứ tự.' }
  })
}

/** Moves to the shared trash and off the website. One that is live also needs the publish right (database guard). */
export async function removeProgramAction(id: string): Promise<ProgramActionResult> {
  return run('cms.page.update', (actor) => patch(actor, id, { deleted_at: new Date().toISOString(), is_visible: false }, 'deleted', 'Đã chuyển vào Thùng rác.'))
}
