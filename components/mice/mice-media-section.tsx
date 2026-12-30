import Image from 'next/image'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import type { MiceMediaItem } from '@/types/mice'

/** Ảnh thật kèm chú thích. Không có nút phát: chưa có video nào để phát. */
function MediaTile({ item }: { item: MiceMediaItem }) {
  return (
    <figure className="overflow-hidden rounded-2xl bg-card shadow-soft">
      {item.coverImage && (
        <div className="relative aspect-[3/2]">
          <Image
            src={item.coverImage}
            alt={item.coverImageAlt ?? item.title}
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
            className="object-cover"
          />
        </div>
      )}
      <figcaption className="px-4 py-3 text-sm font-semibold text-mv-deep-navy">{item.title}</figcaption>
    </figure>
  )
}

export function MiceMediaSection({ items, heading }: { items: MiceMediaItem[]; heading: { eyebrow: string; title: string; description?: string } }) {
  if (items.length === 0) return null

  return (
    <section className="section-py-md border-t border-border bg-background">
      <div className="container-mv">
        <SectionHeader eyebrow={heading.eyebrow} title={heading.title} description={heading.description || undefined} className="max-w-2xl" />

        <Reveal>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <MediaTile key={item.id} item={item} />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
