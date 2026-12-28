import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { cn } from '@/lib/utils'
import { MENTION_KIND_TEXT, resolveMentionLink, visibleMentions, type MediaMentions as MediaMentionsContent, type MentionKind } from '@/lib/about/media-mentions'

const TAG: Record<MentionKind, string> = {
  tv: 'bg-blue-700',
  radio: 'bg-amber-700',
  press: 'bg-rose-700',
  directory: 'bg-emerald-700',
}

const POSITION = { top: 'object-top', center: 'object-center', bottom: 'object-bottom' }

/** "Xuất hiện trên": newspapers, stations and directories that mention Minh Việt (lib/about/media-mentions.ts). */
export function MediaMentions({ content }: { content: MediaMentionsContent }) {
  const mentions = visibleMentions(content)
  if (mentions.length === 0) return null
  return (
    <section id="xuat-hien-tren" className="scroll-mt-24 bg-gradient-to-b from-mv-ice-blue/70 to-white py-16 lg:py-24">
      <div className="container-mv">
        <SectionHeader eyebrow={content.eyebrow} title={content.title} description={content.description} />
        <ul className={cn('mt-10 grid gap-5 sm:grid-cols-2', mentions.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>
          {mentions.map((m, i) => {
            const { label, action } = MENTION_KIND_TEXT[m.kind]
            const { href, external } = resolveMentionLink(m.link)
            const Arrow = external ? ArrowUpRight : ArrowRight
            return (
              <li key={`${m.link}-${i}`}>
                <Link
                  href={href}
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-mv-border-soft transition-shadow hover:shadow-soft-lg"
                >
                  <span className="relative block aspect-video overflow-hidden bg-gradient-to-br from-amber-200 to-amber-400">
                    {m.image ? (
                      <Image
                        src={m.image.src}
                        alt={m.image.alt}
                        fill
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                        className={cn('object-cover', POSITION[m.imagePosition ?? 'top'])}
                      />
                    ) : (
                      <span aria-hidden className="absolute inset-0 grid place-items-center text-balance px-6 text-center font-display text-2xl font-extrabold text-mv-deep-navy">
                        {m.outlet}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-1 flex-col p-5">
                    <span className={cn('self-start rounded-full px-3 py-1 text-xs font-bold text-white', TAG[m.kind])}>{label}</span>
                    <span className="mt-3 text-sm text-muted-foreground">
                      <strong className="font-semibold text-mv-journey-blue">{m.outlet}</strong>
                      {m.date && ` · ${m.date}`}
                    </span>
                    <span className="mt-1.5 font-display text-lg font-bold leading-snug text-mv-deep-navy group-hover:text-mv-journey-blue">{m.title}</span>
                    {m.summary && <span className="mt-2 text-[15px] leading-relaxed text-mv-slate">{m.summary}</span>}
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-mv-journey-blue">
                      {action} <Arrow className="size-4" aria-hidden />
                      {external && <span className="sr-only">(mở tab mới)</span>}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
