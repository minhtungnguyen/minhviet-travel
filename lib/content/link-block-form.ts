import { isPlayableAudioUrl, isSupabaseUrl, parseYouTubeUrl, youTubeWatchUrl } from '@/modules/content/domain/external-media'
import { articleBlockSchema, type PressKind } from '@/modules/content/schemas/content.schema'
import type { LinkBlock } from '@/lib/content/article-form-codec'

/** Form state of the "Chèn video / FM / báo chí" dialog ↔ article block, with Vietnamese messages. */
export type LinkBlockType = LinkBlock['type']

export type LinkBlockForm = {
  type: LinkBlockType
  url: string
  title: string
  /** Newspaper or station. */
  outlet: string
  date: string
  excerpt: string
  kind: PressKind
}

export const EMPTY_LINK_FORM: LinkBlockForm = { type: 'video', url: '', title: '', outlet: '', date: '', excerpt: '', kind: 'article' }

export function linkBlockToForm(block: LinkBlock): LinkBlockForm {
  switch (block.type) {
    case 'video': {
      const url = block.vertical ? `https://www.youtube.com/shorts/${block.videoId}${block.start ? `?t=${block.start}` : ''}` : youTubeWatchUrl(block)
      return { ...EMPTY_LINK_FORM, type: 'video', url, title: block.title ?? '' }
    }
    case 'audio':
      return { ...EMPTY_LINK_FORM, type: 'audio', url: block.url, title: block.title, outlet: block.station ?? '', date: block.airedOn ?? '' }
    case 'press':
      return { type: 'press', url: block.url, title: block.title, outlet: block.outlet, date: block.publishedOn ?? '', excerpt: block.excerpt ?? '', kind: block.kind }
  }
}

export function formToLinkBlock(form: LinkBlockForm): { block: LinkBlock } | { error: string } {
  const url = form.url.trim()
  const title = form.title.trim()
  const outlet = form.outlet.trim()
  if (!url) return { error: 'Hãy dán link vào ô đầu tiên.' }
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(url)) return { error: 'Link chưa đúng. Hãy sao chép nguyên địa chỉ, bắt đầu bằng https://, không phải mã nhúng <iframe>.' }

  let raw: unknown
  if (form.type === 'video') {
    const video = parseYouTubeUrl(url)
    if (!video) return { error: 'Đây không phải link một video YouTube. Video trên trang của đài hoặc Facebook: chọn thẻ “Báo chí”, loại “Video”.' }
    raw = { type: 'video', ...video, title: title || undefined }
  } else {
    if (!title) return { error: form.type === 'audio' ? 'Hãy nhập tên chương trình.' : 'Hãy nhập tiêu đề bài báo.' }
    if (form.type === 'audio') {
      if (parseYouTubeUrl(url)) return { error: 'Đây là link YouTube. Hãy chọn thẻ “Video YouTube” để khách xem, nghe ngay trong bài.' }
      if (isSupabaseUrl(url)) return { error: 'File âm thanh không để trong kho của website (tốn băng thông). Hãy đưa lên YouTube rồi chọn thẻ “Video YouTube”.' }
      raw = { type: 'audio', url, title, station: outlet || undefined, airedOn: form.date || undefined }
    } else {
      if (!outlet) return { error: 'Hãy nhập tên báo hoặc đài.' }
      raw = { type: 'press', kind: form.kind, url, title, outlet, publishedOn: form.date || undefined, excerpt: form.excerpt.trim() || undefined }
    }
  }
  const parsed = articleBlockSchema.safeParse(raw)
  if (!parsed.success) return { error: 'Có ô quá dài hoặc ngày chưa đúng. Hãy kiểm tra lại.' }
  return { block: parsed.data as LinkBlock }
}

/** What visitors will get from the FM link, shown under the field while typing. */
export function audioLinkHint(url: string): string {
  if (!url.trim()) return 'Link file ghi âm (đuôi .mp3, .m4a…) hoặc link trang nghe lại của đài.'
  return isPlayableAudioUrl(url)
    ? 'Link file âm thanh: khách bấm nghe ngay trong bài.'
    : 'Link trang web: bài sẽ hiện nút “Nghe trên trang của đài”.'
}
