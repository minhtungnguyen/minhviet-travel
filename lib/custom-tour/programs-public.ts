import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import { mapPublicProgram, PROGRAM_PUBLIC_COLUMNS, readProgramRows } from '@/lib/custom-tour/programs-store'
import type { SampleProgram, SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'

/** Published programmes, or null when the table cannot be read (before migration 0078, no env, database down). */
async function publishedPrograms(): Promise<SampleProgram[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null
  try {
    const db = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: publicDataFetch('custom-tours') } })
    const rows = await readProgramRows(db, cmsWebsiteId(), PROGRAM_PUBLIC_COLUMNS, true)
    // Table created but the built-in programmes not loaded yet (button in Admin, or seed 0076): never show an empty page.
    if (rows.length === 0) return null
    return rows.map(mapPublicProgram).filter((p): p is SampleProgram => p !== null)
  } catch (error) {
    console.warn('[custom-tour] dùng danh sách dự phòng:', (error as { message?: string })?.message ?? error)
    return null
  }
}

/**
 * Page copy (Nội dung trang → "Chương trình mẫu tour đoàn") + the programmes
 * on the web (Admin → Tour đoàn thiết kế riêng). Every public reader uses this.
 */
export const getSamplePrograms = cache(async (): Promise<SampleProgramsContent> => {
  const [page, programs] = await Promise.all([getCmsPageContent('chuong-trinh-mau'), publishedPrograms()])
  return programs ? { ...page, programs } : page
})
