import Image from 'next/image'
import type { PublicAuthor } from '@/lib/content/content-public'

export function AuthorBox({ author, reviewer }: { author: PublicAuthor | null; reviewer: PublicAuthor | null }) {
  if (!author && !reviewer) return null
  return (
    <section aria-label="Tác giả" className="mt-10 flex flex-col gap-4 rounded-2xl border border-border p-5 sm:flex-row sm:items-start">
      {author?.avatar && (
        <Image src={author.avatar} alt={author.displayName} width={64} height={64} className="size-16 shrink-0 rounded-full object-cover" />
      )}
      <div>
        {author && (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">Tác giả</p>
            <p className="mt-1 font-display text-lg font-bold text-mv-deep-navy">{author.displayName}</p>
            {author.positionTitle && <p className="text-sm text-muted-foreground">{author.positionTitle}</p>}
            {author.bio && <p className="mt-2 text-sm text-foreground">{author.bio}</p>}
          </>
        )}
        {reviewer && (
          <p className="mt-3 text-sm text-muted-foreground">
            Kiểm duyệt nội dung: <span className="font-semibold text-foreground">{reviewer.displayName}</span>
            {reviewer.positionTitle ? `, ${reviewer.positionTitle}` : ''}
          </p>
        )}
      </div>
    </section>
  )
}
