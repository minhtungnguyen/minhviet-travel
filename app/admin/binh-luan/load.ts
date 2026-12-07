import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import type { CommentKind, CommentStatus } from '@/lib/comments/comments'

export type AdminComment = {
  id: string
  pagePath: string
  pageTitle: string
  kind: CommentKind
  parentId: string | null
  authorName: string
  authorEmail: string | null
  body: string
  status: CommentStatus
  isStaffReply: boolean
  verifiedBooking: boolean
  verifiedNote: string | null
  createdAt: string
  replies: AdminComment[]
}

/** Session client: RLS (comment.read / comment.moderate) is the gate. */
export async function commentClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

const toAdmin = (r: Record<string, unknown>): AdminComment => ({
  id: String(r.id),
  pagePath: String(r.page_path ?? ''),
  pageTitle: String(r.page_title ?? ''),
  kind: r.kind as CommentKind,
  parentId: (r.parent_id as string | null) ?? null,
  authorName: String(r.author_name ?? ''),
  authorEmail: (r.author_email as string | null) || null,
  body: String(r.body ?? ''),
  status: r.status as CommentStatus,
  isStaffReply: Boolean(r.is_staff_reply),
  verifiedBooking: Boolean(r.verified_booking),
  verifiedNote: (r.verified_note as string | null) || null,
  createdAt: String(r.created_at),
  replies: [],
})

export async function listAdminComments(status: CommentStatus): Promise<{ items: AdminComment[]; counts: Record<CommentStatus, number> }> {
  const client = await commentClient()
  const { data, error } = await client
    .from('page_comments')
    .select('id, page_path, page_title, kind, parent_id, author_name, author_email, body, status, is_staff_reply, verified_booking, verified_note, created_at')
    .eq('website_id', cmsWebsiteId())
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error) throw new Error(error.message)
  const rows = (data ?? []).map(toAdmin)
  const counts: Record<CommentStatus, number> = { PENDING: 0, APPROVED: 0, REJECTED: 0, SPAM: 0 }
  for (const r of rows) if (!r.parentId) counts[r.status] += 1
  const top = rows.filter((r) => !r.parentId && r.status === status)
  const byId = new Map(top.map((r) => [r.id, r]))
  for (const r of rows) if (r.parentId) byId.get(r.parentId)?.replies.push(r)
  for (const r of top) r.replies.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return { items: top.slice(0, 200), counts }
}

export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /does not exist|schema cache|relation .*page_comments/i.test(message)
}
