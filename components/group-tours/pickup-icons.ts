import { Building2, BusFront, Hotel, Landmark, MapPinHouse, Plane, Route, type LucideIcon } from 'lucide-react'
import type { PickupKind } from '@/lib/group-tour-pickups/schema'

export const PICKUP_ICONS: Record<PickupKind, LucideIcon> = {
  AIRPORT: Plane,
  HOTEL: Hotel,
  STATION: BusFront,
  BORDER: Building2,
  FIXED: Landmark,
  ROUTE: Route,
  CUSTOM: MapPinHouse,
}
