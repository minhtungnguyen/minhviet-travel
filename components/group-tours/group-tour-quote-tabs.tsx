'use client'

import { useEffect, useState } from 'react'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { Info, MapPin } from 'lucide-react'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import type { FinalCtaContent } from '@/types/homepage'
import { hasPriceDifference, pickupLeadLabel, pickupOptionLabel, type GuestPrices, type PickupText, type PublicPickup } from '@/lib/group-tour-pickups/public'
import { OTHER_PICKUP, usePickupChoice } from '@/components/group-tours/use-pickup-choice'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

/** Fired by the departure calendar when a visitor picks a date. */
export const DEPARTURE_PICKED_EVENT = 'group-tour:departure-picked'
export type DeparturePickedDetail = {
  label: string
  /** YYYY-MM-DD */
  date: string
  /** Seats unknown: the request also becomes a question to the supplier. */
  ask?: boolean
  /** Standard price of that day; missing = not priced, or by the option table. */
  prices?: GuestPrices
}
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
  pickups = [],
  pickupText,
  askSeats = false,
}: {
  content: FinalCtaContent
  serviceOptions: { value: string; label: string }[]
  market: GroupTourMarket
  serviceValue: string
  tourName?: string
  booking?: GroupTourPageContent['quote']['booking']
  pickups?: PublicPickup[]
  pickupText: PickupText
  /** Seats must be asked: the form also asks how many people go. */
  askSeats?: boolean
}) {
  const [picked, setPicked] = useState<DeparturePickedDetail>()
  const departure = picked?.label
  const [comparing, setComparing] = useState<string[]>([])
  const [pickupId, choosePickup] = usePickupChoice(pickups)
  const priceDiffers = hasPriceDifference(pickups)
  const pickup = pickups.find((p) => p.id === pickupId)
  const pickupLabel = pickup ? pickupLeadLabel(pickup, pickupText, priceDiffers) : pickupId === OTHER_PICKUP ? pickupText.formOther : undefined

  useEffect(() => {
    const onPick = (event: Event) => setPicked((event as CustomEvent<DeparturePickedDetail>).detail)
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
    pickupLabel && `Điểm đón: ${pickupLabel}`,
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
      {pickups.length > 0 && (
        <label className="mb-4 block rounded-2xl bg-white px-4 py-3 ring-1 ring-mv-border-soft">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-mv-deep-navy">
            <MapPin className="size-4 text-mv-offer-red" /> {pickupText.formLabel}
          </span>
          <select
            value={pickupId}
            onChange={(e) => choosePickup(e.target.value)}
            className="mt-2 h-11 w-full truncate rounded-xl border border-mv-border-soft bg-white px-3 text-sm text-mv-deep-navy"
          >
            <option value="">{pickupText.formEmpty}</option>
            {pickups.map((p) => (
              <option key={p.id} value={p.id}>
                {pickupOptionLabel(p, pickupText)}
              </option>
            ))}
            <option value={OTHER_PICKUP}>{pickupText.formOther}</option>
          </select>
          {pickupLabel && pickup && <span className="mt-2 block text-sm text-foreground/75">{pickupLabel}</span>}
        </label>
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
        groupSize={askSeats}
        prefill={{
          source: 'GROUP_TOUR',
          landingIntent: market === 'INTERNATIONAL' ? 'GROUP_TOUR_INTERNATIONAL' : 'GROUP_TOUR_DOMESTIC',
          serviceType: 'GROUP_TOUR',
          defaultServiceInterest: serviceValue,
          aiContext: context || undefined,
          departureDate: picked?.date,
          submitLabel: booking?.submitLabel,
          successMessage: booking?.successMessage,
          // The homepage line under the button promises a quote; a priced tour says what happens to the hold request.
          ...(booking && { nextSteps: booking.buttonNote }),
        }}
      />
    </div>
  )
}
