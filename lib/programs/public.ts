import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { publicDataFetch, type PublicDataTag } from '@/shared/cache/public-data'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { PROGRAM_PUBLIC_COLUMNS, type ProgramTable } from '@/lib/programs/program-table'

/** Published programmes, or null when the table cannot be read (its SQL not run, no env, database down) or holds none. */
export async function publishedPrograms<P, C extends { title: string }>(store: ProgramTable<P, C>, tag: PublicDataTag): Promise<P[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null
  try {
    const db = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: publicDataFetch(tag) } })
    const rows = await store.readRows(db, cmsWebsiteId(), PROGRAM_PUBLIC_COLUMNS, true)
    // Table created but the programmes not loaded yet (button in Admin): never show an empty page.
    if (rows.length === 0) return null
    return rows.map(store.mapPublic).filter((p): p is NonNullable<typeof p> => p !== null)
  } catch (error) {
    console.warn(`[${store.table}] dùng danh sách dự phòng:`, (error as { message?: string })?.message ?? error)
    return null
  }
}
