import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { PROCESS_START, PUBLIC_DATA_SECONDS } from '@/shared/cache/public-data'
import { createClient } from '@supabase/supabase-js'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import {
  buildThreads,
  PUBLIC_COMMENT_COLUMNS,
  type PublicComment,
  type PublicCommentRow,
} from '@/lib/comments/comments'
import { COMMENT_CMS_KEY, type CommentContent } from '@/lib/comments/comment-content'

/** Every page's comment list. Moderation expires it. */
export const COMMENTS_CACHE_TAG = 'page-comments'

export type CommentsResult = { status: 'ready'; comments: PublicComment[] } | { status: 'unavailable' }

const loadComments = unstable_cache(
  async (path: string): Promise<PublicCommentRow[] | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client
      .from('page_comments')
      .select(PUBLIC_COMMENT_COLUMNS)
      .eq('website_id', cmsWebsiteId())
      .eq('page_path', path)
      .eq('status', 'APPROVED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(300)
    if (error) throw new Error(error.message)
    return (data ?? []) as unknown as PublicCommentRow[]
  },
  ['page-comments-v1', PROCESS_START],
  { tags: [COMMENTS_CACHE_TAG], revalidate: PUBLIC_DATA_SECONDS },
)

/**
 * Approved posts for one page. `unavailable` while the database is not
 * set up (migration 0032 not applied, or no Supabase env): the page then
 * hides the comment area instead of showing a form that cannot save.
 * Never throws.
 */
export const getPageComments = cache(async (path: string): Promise<CommentsResult> => {
  try {
    const rows = await loadComments(path)
    if (!rows) return { status: 'unavailable' }
    return { status: 'ready', comments: buildThreads(rows) }
  } catch (error) {
    console.error('[comments] Không đọc được bình luận, ẩn khu bình luận.', error)
    return { status: 'unavailable' }
  }
})

export async function getCommentContent(): Promise<CommentContent> {
  return (await getCmsPageContent(COMMENT_CMS_KEY)) as CommentContent
}
