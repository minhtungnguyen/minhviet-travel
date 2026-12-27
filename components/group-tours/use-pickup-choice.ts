'use client'

import { useCallback, useEffect, useState } from 'react'

/** Fired by the pickup cards and by "Điểm đón" in the hold form, so both always show the same choice. */
export const PICKUP_PICKED_EVENT = 'group-tour:pickup-picked'
export type PickupPickedDetail = { id: string }
/** "Nơi khác (ghi trong nội dung yêu cầu)" in the form. */
export const OTHER_PICKUP = 'other'

/** A tour with one point has nothing to choose; with several, nothing is picked for the customer. */
export function usePickupChoice(pickups: { id: string }[]): [string, (id: string) => void] {
  const [id, setId] = useState(pickups.length === 1 ? pickups[0].id : '')
  useEffect(() => {
    const onPick = (event: Event) => setId((event as CustomEvent<PickupPickedDetail>).detail.id)
    window.addEventListener(PICKUP_PICKED_EVENT, onPick)
    return () => window.removeEventListener(PICKUP_PICKED_EVENT, onPick)
  }, [])
  const choose = useCallback((next: string) => {
    window.dispatchEvent(new CustomEvent<PickupPickedDetail>(PICKUP_PICKED_EVENT, { detail: { id: next } }))
  }, [])
  return [id, choose]
}
