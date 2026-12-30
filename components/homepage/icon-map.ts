import {
  Briefcase,
  Building2,
  CarFront,
  FerrisWheel,
  Globe,
  Hotel,
  Landmark,
  MapPinned,
  Palmtree,
  Plane,
  Presentation,
  ShieldCheck,
  Ship,
  Sparkles,
  Stamp,
  Ticket,
  Users,
  Users2,
  type LucideIcon,
} from 'lucide-react'
import type { AudienceSegment, ServiceTile } from '@/types/homepage'

/** One line-icon family (Lucide) for every service, so tiles never mix styles. */
export const SERVICE_ICONS: Record<ServiceTile['icon'], LucideIcon> = {
  group: Users,
  briefcase: Briefcase,
  sparkles: Sparkles,
  building: Building2,
  ship: Ship,
  plane: Plane,
  ticket: Ticket,
  globe: Globe,
  hotel: Hotel,
  ferris: FerrisWheel,
  map: MapPinned,
  palm: Palmtree,
  stamp: Stamp,
  shield: ShieldCheck,
  car: CarFront,
  presentation: Presentation,
}

/**
 * Colour families for service icons (Admin picks one per service). Each is
 * a bright gradient badge on a matching pale tile, like coloured shelf
 * labels in a shop: same shape everywhere, colour tells the aisles apart.
 */
export const SERVICE_COLORS: Record<NonNullable<ServiceTile['color']>, { badge: string; tile: string; ring: string }> = {
  // Brand pair used by the homepage grid; white icon on blue, navy icon on gold (both above 4:1).
  blue: { badge: 'from-mv-journey-blue to-mv-brand-blue', tile: 'bg-[#f1f6fc]', ring: 'hover:border-[#a9c6ea]' },
  gold: { badge: 'from-[#ecca80] to-[#cf9a3f] text-mv-deep-navy', tile: 'bg-[#fdf6e6]', ring: 'hover:border-mv-gold-light' },
  sky: { badge: 'from-[#38bdf8] to-[#0284c7]', tile: 'bg-[#ecf8ff]', ring: 'hover:border-[#7dd3fc]' },
  teal: { badge: 'from-[#2dd4bf] to-[#0f766e]', tile: 'bg-[#ebfbf8]', ring: 'hover:border-[#5eead4]' },
  emerald: { badge: 'from-[#34d399] to-[#047857]', tile: 'bg-[#ecfdf4]', ring: 'hover:border-[#6ee7b7]' },
  amber: { badge: 'from-[#fbbf24] to-[#d97706]', tile: 'bg-[#fff8e8]', ring: 'hover:border-[#fcd34d]' },
  orange: { badge: 'from-[#fb923c] to-[#ea580c]', tile: 'bg-[#fff3ea]', ring: 'hover:border-[#fdba74]' },
  rose: { badge: 'from-[#fb7185] to-[#e11d48]', tile: 'bg-[#fff0f3]', ring: 'hover:border-[#fda4af]' },
  violet: { badge: 'from-[#a78bfa] to-[#7c3aed]', tile: 'bg-[#f5f1ff]', ring: 'hover:border-[#c4b5fd]' },
  indigo: { badge: 'from-[#818cf8] to-[#4338ca]', tile: 'bg-[#f0f1ff]', ring: 'hover:border-[#a5b4fc]' },
}

export const SEGMENT_ICONS: Record<AudienceSegment['icon'], LucideIcon> = {
  building: Building2,
  landmark: Landmark,
  users: Users2,
  briefcase: Briefcase,
}
