import { NextResponse, type NextRequest } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { getJob, signedSourceUrl } from '@/lib/ai-import/jobs'

/** Opens an original file of a job: permission + RLS checked, then a 10-minute signed link. */
export async function GET(_req: NextRequest, context: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await context.params
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.run') && !hasPermission(actor, 'ai_import.approve')) return new NextResponse('Không có quyền', { status: 403 })
    const job = await getJob((await getServerSupabaseClient()) as unknown as SupabaseClient, id)
    const file = job?.sourceFiles[Number(n)]
    if (!file) return new NextResponse('Không tìm thấy file', { status: 404 })
    const url = await signedSourceUrl(file.path)
    if (!url) return new NextResponse('Không mở được file', { status: 502 })
    return NextResponse.redirect(url, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return new NextResponse('Cần đăng nhập', { status: 401 })
  }
}
