'use client'

import type { CarMode } from '@/lib/car-rental/car-rental-content'
import { useCarTrip } from '@/components/car-rental/car-trip-provider'

/** Picks a booking mode and scrolls to where that mode's cars are listed (routes, airport or self-drive). */
export function ModeButton({ mode, className, children }: { mode: CarMode; className?: string; children: React.ReactNode }) {
  const { search } = useCarTrip()
  return (
    <button type="button" className={className} onClick={() => search({ mode, picked: '' })} data-car-mode={mode}>
      {children}
    </button>
  )
}
