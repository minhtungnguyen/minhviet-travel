'use client'

import { useEffect, useState } from 'react'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { Info } from 'lucide-react'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import type { FinalCtaContent } from '@/types/homepage'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

/** Fired by the departure calendar when a visitor picks a date. */
export const DEPARTURE_PICKED_EVENT = 'group-tour:departure-picked'
export type DeparturePickedDetail = { label: string }
/** Fired by "Tư vấn cho tôi chọn" under a compare table (bước D1). */
export const COMPARE_ADVICE_EVENT = 'group-tour:compare-advice'
export type CompareAdviceDetail = { tours: string[] }

export function GroupTourQuoteTabs({
  content,
  serviceOptions,
  market,
  serviceValue,
  tourName,
  booking,
}: {
  content: FinalCtaContent
  serviceOptions: { value: string; label: string }[]
  market: GroupTourMarket
  serviceValue: string
  tourName?: string
  booking?: GroupTourPageContent['quote']['booking']
}) {
  const [departure, setDeparture] = useState<string>()
  const [comparing, setComparing] = useState<string[]>([])

  useEffect(() => {
    const onPick = (event: Event) => setDeparture((event as CustomEvent<DeparturePickedDetail>).detail.label)
    const onAdvice = (event: Event) => setComparing((event as CustomEvent<CompareAdviceDetail>).detail.tours.slice(0, 4))
    window.addEventListener(DEPARTURE_PICKED_EVENT, onPick)
    window.addEventListener(COMPARE_ADVICE_EVENT, onAdvice)
    return () => {
      window.removeEventListener(DEPARTURE_PICKED_EVENT, onPick)
      window.removeEventListener(COMPARE_ADVICE_EVENT, onAdvice)
    }
  }, [])

  const context = [
    tourName && `Tour: ${tourName}`,
    departure && `Ngày khởi hành: ${departure}`,
    comparing.length > 1 && `Đang phân vân giữa: ${comparing.join(' / ')}`,
  ]
    .filter(Boolean)
    .join(' | ')

  return (
    <div>
      {comparing.length > 1 && (
        <p className="mb-4 rounded-2xl bg-white px-4 py-3 text-center text-sm font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft">
          Bạn đang phân vân giữa: {comparing.join(', ')}. Ghi thêm nhu cầu (đi với ai, thích nghỉ ngơi hay đi nhiều điểm), Minh Việt sẽ tư vấn tour hợp nhất.
        </p>
      )}
      {departure && (
        <p className="mb-4 rounded-2xl bg-white px-4 py-3 text-center text-sm font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft">
          Ngày bạn chọn: {departure}
        </p>
      )}
      {booking && (
        <p className="mb-4 flex items-center justify-center gap-2 rounded-2xl bg-mv-cream px-4 py-3 text-center text-sm text-mv-deep-navy ring-1 ring-mv-gold/30">
          <Info className="size-4 shrink-0 text-mv-gold-deep" /> {booking.formNote}
        </p>
      )}
      <ConsultationTabs
        content={content}
        serviceOptions={serviceOptions}
        defaultTab="individual"
        prefill={{
          source: 'GROUP_TOUR',
          landingIntent: market === 'INTERNATIONAL' ? 'GROUP_TOUR_INTERNATIONAL' : 'GROUP_TOUR_DOMESTIC',
          serviceType: 'GROUP_TOUR',
          defaultServiceInterest: serviceValue,
          aiContext: context || undefined,
          submitLabel: booking?.submitLabel,
          successMessage: booking?.successMessage,
          // The homepage line under the button promises a quote; a priced tour says what happens to the hold request.
          ...(booking && { nextSteps: booking.buttonNote }),
        }}
      />
    </div>
  )
}
