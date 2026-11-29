import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

/**
 * Colour mood per showroom, so each tab feels like its service: cruises
 * take the sea (turquoise to sky blue), hotels take the warmth of a resort
 * afternoon (sand, coral, amber). Full class strings only, so Tailwind
 * picks them up at build time.
 */
export interface ShowroomTheme {
  /** Hero background wash. */
  heroBg: string
  /** Soft glow blobs behind the hero. */
  glowA: string
  glowB: string
  eyebrow: string
  eyebrowLine: string
  /** Main call to action. */
  cta: string
  ctaOutline: string
  /** Accent text (links, area labels). */
  accent: string
  /** Tinted chips (amenities, counts). */
  chip: string
  /** Alternating section band. */
  band: string
  /** Area banner overlay gradient. */
  bannerOverlay: string
  /** Stat number colour in hero. */
  stat: string
}

export const SHOWROOM_THEME: Record<ShowroomKind, ShowroomTheme> = {
  CRUISE: {
    heroBg: 'bg-gradient-to-br from-cyan-50 via-sky-50 to-white',
    glowA: 'bg-cyan-300/30',
    glowB: 'bg-sky-300/25',
    eyebrow: 'text-cyan-700',
    eyebrowLine: 'bg-cyan-500',
    cta: 'bg-gradient-to-r from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/25 hover:from-cyan-600 hover:to-sky-700',
    ctaOutline: 'border-cyan-500/40 text-cyan-700 hover:border-cyan-600',
    accent: 'text-cyan-700',
    chip: 'bg-cyan-50 text-cyan-800 ring-1 ring-cyan-100',
    band: 'bg-gradient-to-b from-cyan-50/70 to-white',
    bannerOverlay: 'bg-gradient-to-r from-sky-950/80 via-cyan-900/45 to-transparent',
    stat: 'text-cyan-600',
  },
  HOTEL: {
    heroBg: 'bg-gradient-to-br from-amber-50 via-orange-50 to-white',
    glowA: 'bg-amber-300/30',
    glowB: 'bg-rose-300/20',
    eyebrow: 'text-orange-700',
    eyebrowLine: 'bg-orange-400',
    cta: 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/25 hover:from-orange-600 hover:to-rose-600',
    ctaOutline: 'border-orange-400/50 text-orange-700 hover:border-orange-500',
    accent: 'text-orange-700',
    chip: 'bg-orange-50 text-orange-800 ring-1 ring-orange-100',
    band: 'bg-gradient-to-b from-amber-50/70 to-white',
    bannerOverlay: 'bg-gradient-to-r from-stone-950/80 via-orange-950/40 to-transparent',
    stat: 'text-orange-600',
  },
}
