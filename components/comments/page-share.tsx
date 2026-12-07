import { getCommentContent } from '@/lib/comments/get-comments'
import { ShareButton } from '@/components/comments/share-button'
import { SITE_URL } from '@/constants/seo'

/** "Chia sẻ" button for a tour or article page; hidden when switched off in Admin. */
export async function PageShare({ path, title, text, tone, align, className }: { path: string; title: string; text?: string; tone?: 'solid' | 'soft'; align?: 'start' | 'end'; className?: string }) {
  const content = await getCommentContent()
  if (!content.settings.showShare) return null
  return <ShareButton url={`${SITE_URL}${path}`} title={title} text={text} labels={content.share} tone={tone} align={align} className={className} />
}
