import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import { uniqueSlug } from '@/lib/programs/ops'

/**
 * Programmes kept one per row: `custom_tour_programs` (0078) and
 * `student_tour_programs` (0080), same columns. A programme is stored in two
 * copies: `draft` (staff edit it) and `content` (visitors read it). "Đăng"
 * copies the first onto the second for that programme alone.
 */

export const PROGRAM_PUBLIC_COLUMNS = 'id, slug, position, is_visible, is_featured, content'
export const PROGRAM_ADMIN_COLUMNS = `${PROGRAM_PUBLIC_COLUMNS}, draft, draft_version, client_name, published_at, updated_at`

export type ProgramRecord<P> = {
  id: string
  position: number
  /** Lock against overwriting a colleague's save. */
  version: number
  /** Real customer or school, staff only. */
  clientName: string
  onWeb: boolean
  draft: P
  /** null = never published. */
  live: P | null
}

type Row = Record<string, unknown>
/** The database keeps address, on/off and pin in their own columns. */
type RowFields = { slug: string; visible: boolean; featured: boolean }

type DbError = { code?: string; message?: string } | null | undefined
/** Before its SQL is run the website keeps the old list and Admin says what to run. */
export const isMissingProgramsTable = (error: DbError) => Boolean(error && (error.code === '42P01' || error.code === 'PGRST205'))

const DB_PAGE = 500

export function programTable<P, C extends { title: string }>(config: {
  table: string
  /** The JSON of `draft` and `content`: a programme without address, on/off and pin. */
  contentSchema: z.ZodType<C>
  toProgram: (content: C, row: RowFields) => P
}) {
  const { table, contentSchema } = config

  function read(row: Row, json: unknown): P | null {
    const parsed = contentSchema.safeParse(json)
    if (!parsed.success) {
      console.warn(`[${table}] bỏ qua chương trình "${String(row.slug)}": ${parsed.error.issues[0]?.path.join('.')} ${parsed.error.issues[0]?.message}`)
      return null
    }
    return config.toProgram(parsed.data, { slug: String(row.slug), visible: row.is_visible === true, featured: row.is_featured === true })
  }

  return {
    table,
    contentOf: (program: P): C => contentSchema.parse(program),

    mapPublic: (row: Row): P | null => (row.is_visible === true ? read(row, row.content) : null),

    mapAdmin(row: Row): ProgramRecord<P> | null {
      const live = row.content ? read(row, row.content) : null
      const draft = read(row, row.draft)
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
    },

    /** Supabase answers at most 1000 rows without saying it cut the rest. */
    async readRows(client: SupabaseClient, websiteId: string, columns: string, publicOnly = false): Promise<Row[]> {
      const rows: Row[] = []
      for (;;) {
        let query = client.from(table).select(columns).eq('website_id', websiteId).is('deleted_at', null)
        if (publicOnly) query = query.eq('is_visible', true)
        const { data, error } = await query.order('position').order('id').range(rows.length, rows.length + DB_PAGE - 1)
        if (error) throw error
        const page = (data ?? []) as unknown as Row[]
        rows.push(...page)
        if (page.length < DB_PAGE) return rows
      }
    },

    /**
     * Adds one programme as a draft at the end of the list; its address is made
     * from the title. Visitors see nothing until someone presses "Đăng". Used by
     * the form in Admin and by AI Import. null = the table is still empty.
     */
    async createDraft(client: SupabaseClient, websiteId: string, input: { content: C; clientName: string }): Promise<{ id: string; slug: string } | null> {
      const { data: taken, error: listError } = await client.from(table).select('slug, position').eq('website_id', websiteId).is('deleted_at', null)
      if (listError) throw listError
      const rows = (taken ?? []) as { slug: string; position: number }[]
      if (rows.length === 0) return null
      const slug = uniqueSlug(input.content.title, rows.map((r) => r.slug))
      const { data, error } = await client
        .from(table)
        .insert({ draft: input.content, client_name: input.clientName.trim().slice(0, 200) || null, website_id: websiteId, slug, position: Math.max(0, ...rows.map((r) => r.position)) + 1 })
        .select('id')
        .single()
      if (error) throw error
      return { id: String(data.id), slug }
    },
  }
}

export type ProgramTable<P, C extends { title: string }> = ReturnType<typeof programTable<P, C>>
