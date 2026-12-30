import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

/**
 * Brief item 03: photos from the printed company profile only (real
 * Minh Việt groups). Edited in Admin; the first photo is shown large.
 */

export function CaseStudyGallery({ content }: { content: CustomTourContent['gallery'] }) {
  return (
    <section className="section-py-md border-t border-border bg-background">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
          description={content.description || undefined}
          className="max-w-2xl"
        />

        <Reveal>
          <PhotoGallery photos={viewerPhotos(content.items.map((g) => ({ ...g.image, caption: g.caption })), content.title)} title={content.title}>
          <div className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-2">
            {content.items.map((g, i) => (
              <PhotoTrigger
                key={g.image.src + g.caption}
                index={i}
                label={g.caption || g.image.alt}
                className={`aspect-square overflow-hidden rounded-2xl ${i === 0 ? 'lg:col-span-2 lg:row-span-2' : ''}`}
              >
                <Image
                  src={g.image.src}
                  alt={g.image.alt}
                  fill
                  sizes="(min-width: 1024px) 25vw, 45vw"
                  className="object-cover"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-mv-deep-navy/80 via-transparent to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-4 text-sm font-semibold text-white">{g.caption}</span>
              </PhotoTrigger>
            ))}
          </div>
          </PhotoGallery>
        </Reveal>

        <div className="mt-8 flex justify-center">
          <MVButton href={content.cta.href} variant="outline" size="lg">
            {content.cta.label} <ArrowUpRight className="size-5" />
          </MVButton>
        </div>
      </div>
    </section>
  )
}
