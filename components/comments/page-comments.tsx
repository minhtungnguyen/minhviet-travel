import { getCommentContent, getPageComments } from '@/lib/comments/get-comments'
import { pageVariant } from '@/lib/comments/comments'
import { PageCommentsClient } from '@/components/comments/page-comments-client'

/**
 * Hỏi đáp / Bình luận for one tour or article page (brief mục 19).
 * Renders nothing when switched off in Admin → Nội dung trang → Bình luận &
 * Chia sẻ, or while the comments table is not set up yet.
 */
export async function PageComments({ path, title }: { path: string; title: string }) {
  const variant = pageVariant(path)
  if (!variant) return null
  const [content, result] = await Promise.all([getCommentContent(), getPageComments(path)])
  const on = variant === 'tour' ? content.settings.showOnTours : content.settings.showOnArticles
  if (!on || result.status !== 'ready') return null
  return <PageCommentsClient variant={variant} pagePath={path} pageTitle={title} comments={result.comments} content={content} />
}
