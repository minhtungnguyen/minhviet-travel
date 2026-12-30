import type { SupabaseClient } from '@supabase/supabase-js'
import { importSourceSchema, isMissingAiTable, type AiJobStatus, type ImportSource } from '@/lib/ai-import/job-model'
import { driveFileOf } from '@/lib/google-sheets/drive-link'
import { upcoming, type SheetProgram } from '@/lib/supplier-sheets/model'

/** The latest AI Import job of one programme file. */
export type FileImport = { jobId: string; link: string; status: AiJobStatus; tourId?: string }

/** Newest first. RLS: only people with an AI Import permission get rows. A tour deleted since then counts as not imported. */
export async function listFileImports(client: SupabaseClient, supplierId: string): Promise<FileImport[]> {
  const { data, error } = await client
    .from('ai_import_jobs')
    .select('id, status, imported_tour_ids, source:options->source')
    .eq('options->source->>supplierId', supplierId)
    .order('created_at', { ascending: false })
    .limit(300)
  if (isMissingAiTable(error)) return []
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as { id: string; status: AiJobStatus; imported_tour_ids: string[] | null; source: unknown }[]
  const ids = [...new Set(rows.flatMap((r) => r.imported_tour_ids ?? []))]
  const tours = ids.length ? await client.from('group_tours').select('id').in('id', ids).is('deleted_at', null) : null
  if (tours?.error) throw new Error(tours.error.message)
  const alive = new Set((tours?.data ?? []).map((t) => String(t.id)))
  return rows.flatMap((r) => {
    const source = importSourceSchema.safeParse(r.source)
    if (!source.success) return []
    const tourId = r.imported_tour_ids?.find((id) => alive.has(id))
    return [{ jobId: r.id, link: source.data.link, status: r.status === 'imported' && !tourId ? 'rejected' : r.status, tourId }]
  })
}

export type RowState = 'NEW' | 'READING' | 'READY' | 'DONE' | 'FAILED'
const STATE: Record<AiJobStatus, RowState> = { imported: 'DONE', ready: 'READY', queued: 'READING', processing: 'READING', failed: 'FAILED', rejected: 'NEW' }
const ORDER: RowState[] = ['READING', 'READY', 'FAILED', 'DONE', 'NEW']

/** One word for a row with several files: what still needs a person comes first. null = nothing to import. */
export function rowState(p: SheetProgram, imports: FileImport[], hasTour: boolean, today: string): RowState | null {
  const links = p.links.filter(driveFileOf)
  const states = links.flatMap((link) => {
    const job = imports.find((i) => i.link === link)
    return job ? [STATE[job.status]] : []
  })
  const first = ORDER.find((s) => s !== 'NEW' && states.includes(s))
  if (first) return first
  if (hasTour) return 'DONE'
  return links.length && upcoming(p, today).length ? 'NEW' : null
}

/** What the job remembers of the row. No Com: people without cost rights read jobs. */
export function sourceOf(supplier: { id: string; shortName?: string; fullName: string }, priceSheetId: string, p: SheetProgram, link: string, today: string): ImportSource {
  return importSourceSchema.parse({
    supplierId: supplier.id,
    supplierNames: [...new Set([supplier.shortName, supplier.fullName].flatMap((n) => n?.trim() || []))].filter((n) => n.length >= 3).map((n) => n.slice(0, 200)),
    priceSheetId,
    programKey: p.key,
    programTab: p.tab,
    programName: p.name.slice(0, 500),
    link,
    departures: upcoming(p, today).slice(0, 400).map(({ date, price }) => ({ date, price })),
  })
}
