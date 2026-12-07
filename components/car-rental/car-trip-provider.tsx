'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { CarMode } from '@/lib/car-rental/car-rental-content'
import type { TripDetails } from '@/lib/car-rental/car-rental-utils'

/**
 * One trip shared by the whole /car-rental page: the hero search box, the
 * route filter, every "Đặt…" button and the quote form all read and write
 * it. Typing a trip once in the hero is enough; the form at the bottom is
 * already filled in.
 */

const EMPTY_TRIP: TripDetails = {
  mode: 'bao',
  from: '',
  to: '',
  date: '',
  time: '',
  passengers: '',
  luggage: '',
  vehicle: '',
  days: '',
  picked: '',
}

type TripContext = {
  trip: TripDetails
  /** Counts "Tìm xe" presses, so the route board can show its result banner. */
  searchCount: number
  update: (patch: Partial<TripDetails>) => void
  search: (patch?: Partial<TripDetails>) => void
  /** Fill in what the visitor picked and scroll to the quote form. */
  pick: (patch: Partial<TripDetails>) => void
}

const Ctx = createContext<TripContext | null>(null)

export const QUOTE_ANCHOR = 'bao-gia'
export const ROUTES_ANCHOR = 'tuyen-xe'

/** Where "Tìm xe" scrolls to for each mode. */
export const MODE_ANCHOR: Record<CarMode, string> = {
  ghep: ROUTES_ANCHOR,
  bao: ROUTES_ANCHOR,
  'san-bay': 'dua-don-san-bay',
  'tu-lai': 'thue-xe-tu-lai',
}

export function scrollToAnchor(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // Keep the URL shareable and the back button sensible.
  history.replaceState(null, '', `#${id}`)
}

export function CarTripProvider({ children, defaultMode }: { children: React.ReactNode; defaultMode?: CarMode }) {
  const [trip, setTrip] = useState<TripDetails>({ ...EMPTY_TRIP, mode: defaultMode ?? EMPTY_TRIP.mode })
  const [searchCount, setSearchCount] = useState(0)

  const update = useCallback((patch: Partial<TripDetails>) => setTrip((t) => ({ ...t, ...patch })), [])

  const search = useCallback(
    (patch?: Partial<TripDetails>) => {
      const next = { ...trip, ...patch }
      setTrip(next)
      setSearchCount((n) => n + 1)
      requestAnimationFrame(() => scrollToAnchor(MODE_ANCHOR[next.mode]))
    },
    [trip],
  )

  const pick = useCallback((patch: Partial<TripDetails>) => {
    setTrip((t) => ({ ...t, ...patch }))
    requestAnimationFrame(() => scrollToAnchor(QUOTE_ANCHOR))
  }, [])

  const value = useMemo(() => ({ trip, searchCount, update, search, pick }), [trip, searchCount, update, search, pick])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCarTrip(): TripContext {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCarTrip must be used inside <CarTripProvider>')
  return ctx
}

/** A button anywhere on the page that fills the trip and opens the quote form. */
export function PickButton({
  patch,
  className,
  children,
}: {
  patch: Partial<TripDetails>
  className?: string
  children: React.ReactNode
}) {
  const { pick } = useCarTrip()
  return (
    <button type="button" className={className} onClick={() => pick(patch)} data-car-pick={patch.mode}>
      {children}
    </button>
  )
}
