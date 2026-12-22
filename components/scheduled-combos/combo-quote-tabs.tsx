'use client'

import { useEffect, useState } from 'react'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { COMBO_PICKED_EVENT, type ComboPickedDetail } from '@/components/scheduled-combos/combo-booking'
import type { FinalCtaContent } from '@/types/homepage'

/** The shared lead form, tagged with the combo and the date, class and party the visitor picked. */
export function ComboQuoteTabs({ content, serviceOptions, serviceValue, comboName }: { content: FinalCtaContent; serviceOptions: { value: string; label: string }[]; serviceValue: string; comboName: string }) {
  const [picked, setPicked] = useState<string>()
  useEffect(() => {
    const onPick = (event: Event) => setPicked((event as CustomEvent<ComboPickedDetail>).detail.summary)
    window.addEventListener(COMBO_PICKED_EVENT, onPick)
    return () => window.removeEventListener(COMBO_PICKED_EVENT, onPick)
  }, [])

  return (
    <div>
      {picked && (
        <ul className="mb-4 space-y-1 rounded-2xl bg-white px-5 py-4 text-sm text-mv-deep-navy ring-1 ring-mv-border-soft">
          {picked.split(' | ').map((line) => <li key={line}>{line}</li>)}
        </ul>
      )}
      <ConsultationTabs
        content={content}
        serviceOptions={serviceOptions}
        defaultTab="individual"
        prefill={{
          source: 'COMBO_SCHEDULED',
          landingIntent: 'COMBO',
          serviceType: 'COMBO',
          defaultServiceInterest: serviceValue,
          aiContext: [`Combo: ${comboName}`, picked].filter(Boolean).join(' | '),
        }}
      />
    </div>
  )
}
