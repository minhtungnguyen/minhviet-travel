import Image from 'next/image'
import { Quote } from 'lucide-react'
import { Reveal } from '@/components/homepage/reveal'
import { cn } from '@/lib/utils'
import type { LeaderMessageContent } from '@/types/homepage'

/** Shown only once leadership ticked "Đã được lãnh đạo duyệt" and it has a text and a name. */
export function isLeaderMessageLive(leader: LeaderMessageContent): boolean {
  return leader.approved && leader.message.trim() !== '' && leader.name.trim() !== ''
}

/**
 * The approved CEO message (Admin → Nội dung trang → Trang chủ → "Hành
 * trình & năng lực" → Thông điệp từ lãnh đạo): portrait beside the letter.
 * One source for the homepage and /about (brief mục 04 and 17).
 *
 * `fold`: the homepage shows the greeting + first paragraph and folds the
 * rest away; /about shows the whole letter.
 */
export function LeaderMessageCard({ leader, fold = false, className }: { leader: LeaderMessageContent; fold?: boolean; className?: string }) {
  if (!isLeaderMessageLive(leader)) return null
  const paragraphs = leader.message
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const leadParas = fold ? paragraphs.slice(0, 2) : paragraphs
  const moreParas = fold ? paragraphs.slice(2) : []

  return (
    <Reveal className={className}>
      <figure className="grid overflow-hidden rounded-3xl border border-mv-gold/30 bg-gradient-to-br from-white via-white to-mv-sky-cyan/10 shadow-soft lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {leader.image && (
          <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[420px]">
            <Image
              src={leader.image.src}
              alt={leader.image.alt}
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover object-[50%_25%]"
            />
          </div>
        )}
        <div className={cn('flex flex-col justify-center p-6 sm:p-10', !leader.image && 'lg:col-span-2')}>
          <span className="w-fit rounded-full bg-mv-gold/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-mv-gold-deep">
            {leader.category}
          </span>
          {leader.headline && (
            <blockquote className="relative mt-5 pl-9">
              <Quote className="absolute left-0 top-0.5 size-6 text-mv-gold" aria-hidden />
              <p className="text-balance font-display text-xl font-bold leading-snug text-mv-deep-navy sm:text-2xl">{leader.headline}</p>
            </blockquote>
          )}
          <div className="mt-5 space-y-3 text-pretty leading-relaxed text-foreground/80">
            {leadParas.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {moreParas.length > 0 && (
            <details className="group/more mt-3">
              <summary className="cursor-pointer list-none text-sm font-semibold text-mv-journey-blue hover:underline [&::-webkit-details-marker]:hidden">
                <span className="group-open/more:hidden">Đọc toàn bộ thông điệp</span>
                <span className="hidden group-open/more:inline">Thu gọn</span>
              </summary>
              <div className="mt-3 space-y-3 text-pretty leading-relaxed text-foreground/80">
                {moreParas.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </details>
          )}
          <figcaption className="mt-6 border-t border-border pt-5">
            {leader.signOff && <p className="text-sm italic text-muted-foreground">{leader.signOff}</p>}
            <p className="mt-1 font-display text-lg font-bold text-mv-deep-navy">{leader.name}</p>
            {leader.jobTitle && <p className="text-sm text-muted-foreground">{leader.jobTitle}</p>}
          </figcaption>
        </div>
      </figure>
    </Reveal>
  )
}
