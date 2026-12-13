import type { AdminNavGroup } from '@/lib/admin/nav-config'
import { ADMIN_NAV_GROUPS } from '@/lib/admin/nav-config'

/**
 * Static Tailwind class sets per nav group colour. Kept as literal strings
 * (never built from template pieces) so Tailwind's scanner picks them up.
 */
type Tone = {
  /** Icon tile on a white card (dashboard). */
  tile: string
  /** Small dot next to a section heading. */
  dot: string
  /** Card border on hover. */
  hoverBorder: string
  /** Icon colour on the navy sidebar. */
  onDark: string
  /** Icon colour inside the white "active" pill on the sidebar. */
  active: string
}

const TONES: Record<string, Tone> = {
  gold: { tile: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500', hoverBorder: 'hover:border-amber-300', onDark: 'text-amber-300', active: 'text-amber-600' },
  blue: { tile: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500', hoverBorder: 'hover:border-sky-300', onDark: 'text-sky-300', active: 'text-sky-600' },
  orange: { tile: 'bg-orange-100 text-orange-600', dot: 'bg-orange-500', hoverBorder: 'hover:border-orange-300', onDark: 'text-orange-300', active: 'text-orange-500' },
  teal: { tile: 'bg-teal-100 text-teal-700', dot: 'bg-teal-500', hoverBorder: 'hover:border-teal-300', onDark: 'text-teal-300', active: 'text-teal-600' },
  violet: { tile: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500', hoverBorder: 'hover:border-violet-300', onDark: 'text-violet-300', active: 'text-violet-600' },
  emerald: { tile: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500', hoverBorder: 'hover:border-emerald-300', onDark: 'text-emerald-300', active: 'text-emerald-600' },
  fuchsia: { tile: 'bg-fuchsia-100 text-fuchsia-700', dot: 'bg-fuchsia-500', hoverBorder: 'hover:border-fuchsia-300', onDark: 'text-fuchsia-300', active: 'text-fuchsia-600' },
  indigo: { tile: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500', hoverBorder: 'hover:border-indigo-300', onDark: 'text-indigo-200', active: 'text-indigo-600' },
}

export function groupTone(group: AdminNavGroup): Tone {
  return TONES[ADMIN_NAV_GROUPS[group].tone] ?? TONES.blue
}
