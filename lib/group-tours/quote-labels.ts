import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'

/** Button text for a picked date: a priced date is a hold request, an unpriced one a quote request. `ask`: seats must be asked first. */
export function dateButtonText(quote: GroupTourPageContent['quote'], priced: boolean, date: string, ask = false): string {
  return (ask ? quote.ask.dateButton : priced ? quote.booking.dateButton : quote.dateButton).replaceAll('{date}', date)
}
