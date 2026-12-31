import { ArrowRight, MessageCircle } from 'lucide-react'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { formatDate } from '@/lib/group-tours/derive'
import { dateButtonText } from '@/lib/group-tours/quote-labels'
import { cn } from '@/lib/utils'

/** The button under a picked date. Seats unknown: "Hỏi chỗ ngày …" and Zalo side by side. */
export function DateRequest({ quote, date, priced, ask, zaloHref, className }: { quote: GroupTourPageContent['quote']; date: string; priced: boolean; ask?: boolean; zaloHref: string; className?: string }) {
  const note = ask ? quote.ask.buttonNote : priced ? quote.booking.buttonNote : undefined
  return (
    <div className={className}>
      <div className={cn('grid gap-2', ask && 'sm:grid-cols-[3fr_2fr]')}>
        <a href="#bao-gia" className="flex items-center justify-center gap-2 rounded-2xl bg-mv-offer-red px-5 py-3 font-semibold text-white shadow-md hover:opacity-95">
          {dateButtonText(quote, priced, formatDate(date).dmy, ask)} <ArrowRight className="size-4 shrink-0" />
        </a>
        {ask && (
          <a href={zaloHref} target="_blank" rel="noopener noreferrer" data-contact="zalo" className="flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-mv-journey-blue">
            <MessageCircle className="size-4 shrink-0" /> {quote.ask.zaloButton}
          </a>
        )}
      </div>
      {note && <p className="mt-2 text-center text-xs text-foreground/75">{note}</p>}
    </div>
  )
}
