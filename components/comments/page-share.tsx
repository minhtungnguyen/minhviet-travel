import { getCommentContent } from '@/lib/comments/get-comments'
import { ShareButton, type ShareLabels } from '@/components/comments/share-button'
import { SITE_URL } from '@/constants/seo'

/**
 * Labels of the "Chia sẻ" button (Admin → Nội dung trang → "Bình luận &
 * Chia sẻ"), or null when the button is switched off there. For lists of
 * cards that render the client ShareButton themselves.
 */
export async function getShareLabels(): Promise<ShareLabels | null> {
  const content = await getCommentContent()
  return content.settings.showShare ? content.share : null
}

/** "Chia sẻ" button for a tour, article or deal page; hidden when switched off in Admin. */
export async function PageShare({ path, title, text, tone, align, className }: { path: string; title: string; text?: string; tone?: 'solid' | 'soft'; align?: 'start' | 'end'; className?: string }) {
  const labels = await getShareLabels()
  if (!labels) return null
  return <ShareButton url={`${SITE_URL}${path}`} title={title} text={text} labels={labels} tone={tone} align={align} className={className} />
}
