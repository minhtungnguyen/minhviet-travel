import { ExternalLink, Newspaper, Radio, Tv } from 'lucide-react'
import { formatCalendarDate } from '@/modules/content/domain/external-media'
import type { PressKind } from '@/modules/content/schemas/content.schema'

const KINDS: Record<PressKind, { Icon: typeof Newspaper; action: string }> = {
  article: { Icon: Newspaper, action: 'Đọc bài gốc' },
  video: { Icon: Tv, action: 'Xem trên trang của đài' },
  audio: { Icon: Radio, action: 'Nghe trên trang của đài' },
}

/** Card to a story on a newspaper or station site. We summarise and link, never copy the story. */
export function ArticlePressCard({
  kind,
  url,
  title,
  outlet,
  publishedOn,
  excerpt,
}: {
  kind: PressKind
  url: string
  title: string
  outlet: string
  publishedOn?: string
  excerpt?: string
}) {
  const { Icon, action } = KINDS[kind]
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex gap-4 rounded-2xl border border-mv-border-soft bg-white p-5 shadow-sm transition-shadow hover:shadow-soft-lg"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-mv-mist-blue text-mv-journey-blue">
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-muted-foreground">
          <strong className="font-semibold text-mv-journey-blue">{outlet}</strong>
          {publishedOn && ` · ${formatCalendarDate(publishedOn)}`}
        </span>
        <span className="mt-1 block font-display text-lg font-bold leading-snug text-mv-deep-navy group-hover:text-mv-journey-blue">{title}</span>
        {excerpt && <span className="mt-1.5 block text-[15px] text-muted-foreground">{excerpt}</span>}
        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue">
          {action} <ExternalLink className="size-4" aria-hidden />
        </span>
      </span>
    </a>
  )
}
