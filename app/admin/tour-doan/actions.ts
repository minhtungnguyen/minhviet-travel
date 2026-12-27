'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { publishPageAction, type SaveResult } from '@/app/admin/noi-dung/actions'
import { storePageDraft } from '@/app/admin/noi-dung/store'
import { loadProgramAdmin, PROGRAMS_PAGE_KEY } from '@/app/admin/tour-doan/load'
import { moveProgram, removeProgram, replaceProgram, toggleProgram, uniqueSlug, type ProgramOpResult } from '@/lib/custom-tour/program-ops'
import { programSchema, SAMPLE_PROGRAMS_PATH, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'

export type ProgramSaveResult = SaveResult & { program?: SampleProgram }

const DENIED: SaveResult = { ok: false, message: 'Bạn không có quyền sửa chương trình tour.' }

async function change(op: (programs: SampleProgram[]) => ProgramOpResult, message: string): Promise<SaveResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.page.update')) return DENIED
    const { stored } = await loadProgramAdmin()
    const result = op(stored.programs)
    if (!result.ok) return result
    const built = await storePageDraft(actor, PROGRAMS_PAGE_KEY, { ...stored, programs: result.programs })
    if (!built.ok) return { ok: false, message: `Chưa lưu được: ${built.errors[0]?.message ?? 'dữ liệu chưa hợp lệ'}` }
    revalidatePath('/admin/tour-doan', 'layout')
    return { ok: true, message }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** `slug` null = a new programme; its address is made from the title. */
export async function saveProgramAction(slug: string | null, value: unknown, openedAs: string): Promise<ProgramSaveResult> {
  const candidate = { ...(value as Record<string, unknown>), slug: slug ?? 'tam' }
  const parsed = programSchema.safeParse(candidate)
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Có ô chưa hợp lệ, xem các dòng báo đỏ.',
      errors: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    }
  }
  let program: SampleProgram = parsed.data
  const result = await change((programs) => {
    if (slug) return replaceProgram(programs, slug, parsed.data, openedAs)
    program = { ...parsed.data, slug: uniqueSlug(parsed.data.title, programs) }
    return { ok: true, programs: [...programs, program] }
  }, 'Đã lưu nháp. Khách chưa thấy cho tới khi bấm "Đưa lên web".')
  return result.ok ? { ...result, program } : result
}

export async function toggleProgramAction(slug: string, field: 'show' | 'featured', value: boolean): Promise<SaveResult> {
  if (field !== 'show' && field !== 'featured') return { ok: false, message: 'Thao tác không hợp lệ.' }
  return change((programs) => toggleProgram(programs, slug, field, value === true), 'Đã lưu nháp.')
}

export async function moveProgramAction(slug: string, step: -1 | 1): Promise<SaveResult> {
  return change((programs) => moveProgram(programs, slug, step === -1 ? -1 : 1), 'Đã đổi thứ tự (nháp).')
}

export async function removeProgramAction(slug: string): Promise<SaveResult> {
  return change((programs) => removeProgram(programs, slug), 'Đã xóa khỏi danh sách (nháp).')
}

export async function publishProgramsAction(): Promise<SaveResult> {
  const result = await publishPageAction(PROGRAMS_PAGE_KEY)
  if (result.ok) {
    revalidatePath(SAMPLE_PROGRAMS_PATH, 'layout')
    revalidatePath('/tour-thiet-ke')
    revalidatePath('/admin/tour-doan', 'layout')
  }
  return result
}
