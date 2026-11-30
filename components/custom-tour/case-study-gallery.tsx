import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'

/**
 * Brief item 03: photos from the printed company profile only (real
 * Minh Việt groups). The old set used stock images, one captioned
 * "Ký kết hợp tác chiến lược" with no such signing on record.
 */
const IMG = '/images/ho-so-nang-luc'
const GALLERY = [
  { image: `${IMG}/doanh-nghiep-4.webp`, caption: 'Gala dinner doanh nghiệp', span: 'lg:col-span-2 lg:row-span-2' },
  { image: `${IMG}/doanh-nghiep-1.webp`, caption: 'Team building ngoài trời', span: '' },
  { image: `${IMG}/ly-do-chon.webp`, caption: 'Đoàn doanh nghiệp tại cáp treo Cát Hải', span: '' },
  { image: `${IMG}/dv-du-thuyen.webp`, caption: 'Đoàn khách đi tàu trên vịnh', span: '' },
  { image: `${IMG}/tuyen-diem-3.webp`, caption: 'Đoàn khách tại Tràng An, Ninh Bình', span: '' },
] as const

export function CaseStudyGallery() {
  return (
    <section className="section-py-md border-t border-border bg-background">
      <div className="container-mv">
        <SectionHeader
          eyebrow="Hình ảnh thực tế"
          title="Những gì Minh Việt từng dựng lên"
          description="Một phần hình ảnh từ các chương trình doanh nghiệp và MICE đã triển khai."
          className="max-w-2xl"
        />

        <Reveal>
          <div className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-2">
            {GALLERY.map((g) => (
              <div
                key={g.image + g.caption}
                className={`group relative aspect-square overflow-hidden rounded-2xl ${g.span}`}
              >
                <Image
                  src={g.image}
                  alt={g.caption}
                  fill
                  sizes="(min-width: 1024px) 25vw, 45vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-mv-deep-navy/80 via-transparent to-transparent" />
                <p className="absolute inset-x-0 bottom-0 p-4 text-sm font-semibold text-white">{g.caption}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <div className="mt-8 flex justify-center">
          <MVButton href="/mice" variant="outline" size="lg">
            Xem năng lực tổ chức <ArrowUpRight className="size-5" />
          </MVButton>
        </div>
      </div>
    </section>
  )
}
