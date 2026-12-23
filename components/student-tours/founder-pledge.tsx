import { Quote } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { Reveal } from '@/components/mv/reveal'
import type { StudentToursContent } from '@/lib/student-tours/student-tours-content'
import { cn } from '@/lib/utils'

/**
 * Lời cam kết của người sáng lập, dưới khối an toàn 3 lớp.
 *
 * Có ảnh: chân dung tan dần vào nền xanh đậm (máy tính: ảnh trái, chữ phải;
 * điện thoại: ảnh trên, chữ dưới). Tắt ảnh: thẻ trích dẫn chỉ có chữ.
 */
export function FounderPledge({ pledge }: { pledge: StudentToursContent['safety']['pledge'] }) {
  if (!pledge.enabled || !pledge.quote) return null
  const photo = pledge.showPhoto ? pledge.photo : null

  return (
    <Reveal className="mt-12">
      <figure
        className={cn(
          'relative mx-auto overflow-hidden rounded-3xl bg-mv-deep-navy text-white shadow-[0_24px_60px_rgba(2,6,23,0.22)]',
          photo ? 'max-w-5xl md:grid md:min-h-[440px] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : 'max-w-3xl',
        )}
      >
        {photo && (
          <div className="relative aspect-[1/1] md:aspect-auto">
            <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 430px, (min-width: 768px) 42vw, 100vw" className="object-cover object-top" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-mv-deep-navy via-mv-deep-navy/10 via-40% to-transparent" />
            <div aria-hidden className="absolute inset-y-0 right-0 hidden w-2/5 bg-gradient-to-l from-mv-deep-navy to-transparent md:block" />
          </div>
        )}
        <div className={cn('relative flex flex-col justify-center', photo ? 'px-6 pb-8 pt-2 sm:px-8 md:py-12 md:pl-6 md:pr-12' : 'p-8 md:p-10')}>
          <Quote className="size-9 rotate-180 fill-mv-gold text-mv-gold" aria-hidden />
          {pledge.eyebrow && <p className="mt-4 text-xs font-bold uppercase tracking-wider text-mv-gold">{pledge.eyebrow}</p>}
          <blockquote className="mt-3 text-pretty text-lg leading-relaxed md:text-xl md:leading-relaxed">{pledge.quote}</blockquote>
          {pledge.name && (
            <figcaption className="mt-6 border-t border-white/15 pt-5">
              <span className="block font-heading text-lg font-bold text-white">{pledge.name}</span>
              {pledge.role && <span className="mt-0.5 block text-sm text-white/75">{pledge.role}</span>}
            </figcaption>
          )}
        </div>
      </figure>
    </Reveal>
  )
}
