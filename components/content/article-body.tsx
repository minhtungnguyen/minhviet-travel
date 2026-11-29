import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Info, Lightbulb, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import type { TocEntry } from '@/modules/content/domain/article-content'

/**
 * Renders the structured article body. Every block type has a fixed
 * component and all text is rendered as text (React escapes it), so no
 * editor input can become HTML or script.
 */
export function ArticleBody({ blocks, toc, mediaUrls }: { blocks: ArticleBlock[]; toc: TocEntry[]; mediaUrls: Record<string, string> }) {
  // toc is built from the heading blocks in body order: map block index → anchor id.
  const headingIds = new Map<number, string>()
  blocks.reduce((tocIndex, block, blockIndex) => {
    if (block.type !== 'heading') return tocIndex
    const entry = toc[tocIndex]
    if (entry) headingIds.set(blockIndex, entry.id)
    return tocIndex + 1
  }, 0)
  return (
    <div className="flex flex-col gap-5 text-base leading-relaxed text-foreground sm:text-[17px]">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'paragraph':
            return (
              <p key={index} className="whitespace-pre-line">
                {block.text}
              </p>
            )
          case 'heading': {
            const id = headingIds.get(index)
            const Tag = block.level === 2 ? 'h2' : 'h3'
            return (
              <Tag
                key={index}
                id={id}
                className={cn(
                  'scroll-mt-32 text-balance font-display font-bold text-mv-deep-navy lg:scroll-mt-52',
                  block.level === 2 ? 'mt-6 text-2xl' : 'mt-3 text-xl',
                )}
              >
                {block.text}
              </Tag>
            )
          }
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul'
            return (
              <List key={index} className={cn('flex flex-col gap-2 pl-6', block.ordered ? 'list-decimal' : 'list-disc')}>
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </List>
            )
          }
          case 'image': {
            const src = block.src ?? (block.mediaId ? mediaUrls[block.mediaId] : undefined)
            if (!src) return null
            return (
              <figure key={index} className="my-2">
                <div className="relative aspect-[16/9] overflow-hidden rounded-2xl">
                  <Image src={src} alt={block.alt} fill sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" />
                </div>
                {block.caption && <figcaption className="mt-2 text-center text-sm text-muted-foreground">{block.caption}</figcaption>}
              </figure>
            )
          }
          case 'gallery': {
            const images = block.images.flatMap((image) => {
              const src = image.mediaId ? mediaUrls[image.mediaId] : image.src
              return src ? [{ src, alt: image.alt }] : []
            })
            if (!images.length) return null
            return (
              <figure key={index} className="my-2">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {images.map((image, i) => (
                    <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-mv-mist-blue/40">
                      <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 360px, 50vw" className="object-cover" />
                    </div>
                  ))}
                </div>
                {block.caption && <figcaption className="mt-2 text-center text-sm text-muted-foreground">{block.caption}</figcaption>}
              </figure>
            )
          }
          case 'quote':
            return (
              <blockquote key={index} className="border-l-4 border-mv-journey-blue bg-mv-mist-blue/40 px-5 py-4 italic">
                <p>{block.text}</p>
                {block.cite && <footer className="mt-2 text-sm not-italic text-muted-foreground">— {block.cite}</footer>}
              </blockquote>
            )
          case 'callout': {
            const Icon = block.tone === 'warning' ? TriangleAlert : block.tone === 'tip' ? Lightbulb : Info
            return (
              <aside
                key={index}
                className={cn(
                  'flex gap-3 rounded-xl border px-4 py-3 text-[15px]',
                  block.tone === 'warning' ? 'border-amber-300 bg-amber-50' : 'border-mv-border-soft bg-mv-mist-blue/40',
                )}
              >
                <Icon className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" aria-hidden />
                <p>{block.text}</p>
              </aside>
            )
          }
          case 'faq':
            return (
              <section key={index} className="mt-4" aria-label={block.title ?? 'Câu hỏi thường gặp'}>
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{block.title ?? 'Câu hỏi thường gặp'}</h2>
                <div className="mt-4 divide-y divide-border rounded-2xl border border-border">
                  {block.items.map((item, i) => (
                    <details key={i} className="group px-5 py-4">
                      <summary className="cursor-pointer list-none font-semibold text-mv-deep-navy marker:hidden">
                        {item.question}
                      </summary>
                      <p className="mt-2 whitespace-pre-line text-muted-foreground">{item.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )
          case 'cta':
            return (
              <aside key={index} className="my-2 rounded-2xl bg-mv-deep-navy p-6 text-white">
                <p className="font-display text-xl font-bold">{block.title}</p>
                {block.description && <p className="mt-2 text-white/75">{block.description}</p>}
                <Link
                  href={block.href}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-mv-deep-navy transition-colors hover:bg-mv-mist-blue"
                >
                  {block.label} <ArrowRight className="size-4" aria-hidden />
                </Link>
              </aside>
            )
        }
      })}
    </div>
  )
}

export function TableOfContents({ entries }: { entries: TocEntry[] }) {
  if (entries.length < 2) return null
  return (
    <nav aria-label="Mục lục" className="rounded-2xl border border-mv-border-soft bg-mv-mist-blue/30 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">Mục lục</p>
      <ol className="mt-3 flex flex-col gap-2 text-sm">
        {entries.map((entry) => (
          <li key={entry.id} className={cn(entry.level === 3 && 'pl-4')}>
            <a href={`#${entry.id}`} className="text-mv-deep-navy transition-colors hover:text-mv-journey-blue">
              {entry.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
