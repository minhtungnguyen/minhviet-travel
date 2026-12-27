import { createLucideIcon } from 'lucide-react'

/** Vehicles lucide has no icon for, drawn on its 24px grid so they sit next to Plane, Bus and Ship. */
export const HighSpeedTrainIcon = createLucideIcon('high-speed-train', [
  ['path', { d: 'M2 6h7c7 0 13 4.5 13 8 0 2-2 3-5 3H2', key: 'body' }],
  ['path', { d: 'M2 11h6V6', key: 'window' }],
  ['path', { d: 'M13 6.7V11h6.5', key: 'cab' }],
  ['path', { d: 'M2 21h20', key: 'rail' }],
])

export const FastFerryIcon = createLucideIcon('fast-ferry', [
  ['path', { d: 'M2 14h20l-3 4H5z', key: 'hull' }],
  ['path', { d: 'M5 14v-4h9l4 4', key: 'deck' }],
  ['path', { d: 'M8 10V6h3l2 4', key: 'bridge' }],
  ['path', { d: 'M3 22h6M12 22h9', key: 'wake' }],
])

export const SpeedboatIcon = createLucideIcon('speedboat', [
  ['path', { d: 'M3 12h19c-1 4-4 6-8 6H6c-2 0-3-2-3-6z', key: 'hull' }],
  ['path', { d: 'M9 12l3-5h3', key: 'windshield' }],
  ['path', { d: 'M2 22h4M9 22h6M18 22h3', key: 'wake' }],
])

export const SleeperBusIcon = createLucideIcon('sleeper-bus', [
  ['path', { d: 'M5 18H3a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h15a3 3 0 0 1 3 3v10a1 1 0 0 1-1 1h-2M9 18h6', key: 'body' }],
  ['path', { d: 'M6 8v6M6 12h11v2M9 9.5h3', key: 'bed' }],
  ['circle', { cx: '7', cy: '18', r: '2', key: 'wheel-1' }],
  ['circle', { cx: '17', cy: '18', r: '2', key: 'wheel-2' }],
])
