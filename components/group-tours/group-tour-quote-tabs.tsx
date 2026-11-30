'use client'

import { useEffect, useState } from 'react'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import type { FinalCtaContent } from '@/types/homepage'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

/** Fired by the departure calendar when a visitor picks a date. */
export const DEPARTURE_PICKED_EVENT = 'group-tour:departure-picked'
export type DeparturePickedDetail = { label: string }

export function GroupTourQuoteTabs({
  content,
  serviceOptions,
  market,
  serviceValue,
  tourName,
}: {
  content: FinalCtaContent
  serviceOptions: { value: string; label: string }[]
  market: GroupTourMarket
  serviceValue: string
  tourName?: string
}) {
  const [departure, setDeparture] = useState<string>()

  useEffect(() => {
    const onPick = (event: Event) => setDeparture((event as CustomEvent<DeparturePickedDetail>).detail.label)
    window.addEventListener(DEPARTURE_PICKED_EVENT, onPick)
    return () => window.removeEventListener(DEPARTURE_PICKED_EVENT, onPick)
  }, [])

  const context = [tourName && `Tour: ${tourName}`, departure && `Ngày khởi hành: ${departure}`].filter(Boolean).join(' | ')

  return (
    <div>
      {departure && (
        <p className="mb-4 rounded-2xl bg-white/10 px-4 py-3 text-center text-sm font-semibold text-white ring-1 ring-white/25">
          Ngày bạn chọn: {departure}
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
        }}
      />
    </div>
  )
}
