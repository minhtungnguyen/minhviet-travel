import type { SupabaseClient } from '@supabase/supabase-js'
import { programContentSchema, type ProgramContent, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'

/**
 * Rows of `custom_tour_programs` (migration 0078). A programme is stored in
 * two copies: `draft` (staff edit it) and `content` (visitors read it).
 * "Đăng" copies the first onto the second for that programme alone.
 */

export const PROGRAMS_TABLE = 'custom_tour_programs'
export const PROGRAM_PUBLIC_COLUMNS = 'id, slug, position, is_visible, is_featured, content'
export const PROGRAM_ADMIN_COLUMNS = `${PROGRAM_PUBLIC_COLUMNS}, draft, draft_version, client_name, published_at, updated_at`

export type ProgramAdminRecord = {
  id: string
  position: number
  /** Lock against overwriting a colleague's save. */
  version: number
  /** Real customer, staff only. */
  clientName: string
  onWeb: boolean
  draft: SampleProgram
  /** null = never published. */
  live: SampleProgram | null
}

type Row = Record<string, unknown>

/** The database keeps address, on/off and pin in their own columns. */
export function contentOf(program: SampleProgram): ProgramContent {
  return programContentSchema.parse(program)
}

function toProgram(row: Row, json: unknown): SampleProgram | null {
  const parsed = programContentSchema.safeParse(json)
  if (!parsed.success) {
    console.warn(`[custom-tour] bỏ qua chương trình "${String(row.slug)}": ${parsed.error.issues[0]?.path.join('.')} ${parsed.error.issues[0]?.message}`)
    return null
  }
  return { ...parsed.data, slug: String(row.slug), show: row.is_visible === true, featured: row.is_featured === true }
}

export function mapPublicProgram(row: Row): SampleProgram | null {
  return row.is_visible === true ? toProgram(row, row.content) : null
}

export function mapAdminProgram(row: Row): ProgramAdminRecord | null {
  const live = row.content ? toProgram(row, row.content) : null
  const draft = toProgram(row, row.draft)
  if (!draft) return null
  return {
    id: String(row.id),
    position: Number(row.position) || 0,
    version: Number(row.draft_version) || 1,
    clientName: typeof row.client_name === 'string' ? row.client_name : '',
    onWeb: row.is_visible === true,
    draft,
    live,
  }
}

type DbError = { code?: string; message?: string } | null | undefined
/** Before migration 0078 the website keeps the built-in list and Admin says what to run. */
export const isMissingProgramsTable = (error: DbError) => Boolean(error && (error.code === '42P01' || error.code === 'PGRST205'))

const DB_PAGE = 500
/** Supabase answers at most 1000 rows without saying it cut the rest. */
export async function readProgramRows(client: SupabaseClient, websiteId: string, columns: string, publicOnly = false): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    let query = client.from(PROGRAMS_TABLE).select(columns).eq('website_id', websiteId).is('deleted_at', null)
    if (publicOnly) query = query.eq('is_visible', true)
    const { data, error } = await query.order('position').order('id').range(rows.length, rows.length + DB_PAGE - 1)
    if (error) throw error
    const page = (data ?? []) as unknown as Row[]
    rows.push(...page)
    if (page.length < DB_PAGE) return rows
  }
}
