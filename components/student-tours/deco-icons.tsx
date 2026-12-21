import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Biểu tượng trang trí vẽ bằng SVG cho trang "Học qua trải nghiệm"
 * (owner 21/12/2026: "ICON sống động nghệ thuật ở góc mỗi Section").
 * Thuần trang trí: aria-hidden, không bắt chuột, bay nhẹ (animate-float,
 * tự tắt khi máy bật giảm chuyển động). Bật/tắt theo section trong CMS.
 */

/** Gradient dùng chung; đặt một lần ở đầu trang. */
export function DecoDefs() {
  const g = (id: string, a: string, b: string) => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  )
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        {g('mvdY', '#FDE047', '#F59E0B')}
        {g('mvdG', '#86EFAC', '#16A34A')}
        {g('mvdB', '#93C5FD', '#1D4ED8')}
        {g('mvdV', '#C4B5FD', '#6D28D9')}
        {g('mvdR', '#FCA5A5', '#DC2626')}
        {g('mvdC', '#67E8F9', '#0891B2')}
      </defs>
    </svg>
  )
}

const ICONS = {
  plane: (
    <>
      <path d="M8 52 L92 14 L60 86 L46 60 Z" fill="url(#mvdB)" />
      <path d="M46 60 L92 14 L38 54 Z" fill="#fff" opacity=".55" />
      <path d="M8 52 Q-14 66 -30 92" stroke="#1D4ED8" strokeWidth="3" strokeDasharray="6 8" fill="none" strokeLinecap="round" />
    </>
  ),
  sprout: (
    <>
      <path d="M50 95 V50" stroke="#15803D" strokeWidth="6" strokeLinecap="round" />
      <path d="M50 55 C20 55 10 30 12 14 C35 14 50 30 50 55Z" fill="url(#mvdG)" />
      <path d="M50 48 C75 48 90 28 88 8 C64 8 50 24 50 48Z" fill="url(#mvdG)" />
      <ellipse cx="50" cy="96" rx="26" ry="6" fill="#92400E" opacity=".35" />
    </>
  ),
  sun: (
    <>
      <circle cx="50" cy="50" r="22" fill="url(#mvdY)" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="47" y="6" width="6" height="16" rx="3" fill="#F59E0B" transform={`rotate(${a} 50 50)`} />
      ))}
    </>
  ),
  compass: (
    <>
      <circle cx="50" cy="50" r="40" fill="url(#mvdG)" />
      <circle cx="50" cy="50" r="31" fill="#fff" />
      <path d="M50 22 L58 50 L50 78 L42 50Z" fill="#DC2626" />
      <path d="M50 50 L58 50 L50 78 L42 50Z" fill="#334155" />
      <circle cx="50" cy="50" r="5" fill="#fff" stroke="#334155" strokeWidth="2" />
    </>
  ),
  rocket: (
    <>
      <path d="M50 6 C72 22 74 52 64 74 H36 C26 52 28 22 50 6Z" fill="url(#mvdC)" />
      <circle cx="50" cy="38" r="9" fill="#fff" stroke="#0E7490" strokeWidth="4" />
      <path d="M36 60 L20 80 L38 76Z M64 60 L80 80 L62 76Z" fill="#DC2626" />
      <path d="M42 76 Q50 100 58 76Z" fill="url(#mvdY)" />
    </>
  ),
  atom: (
    <>
      <g fill="none" stroke="url(#mvdC)" strokeWidth="5">
        <ellipse cx="50" cy="50" rx="42" ry="16" />
        <ellipse cx="50" cy="50" rx="42" ry="16" transform="rotate(60 50 50)" />
        <ellipse cx="50" cy="50" rx="42" ry="16" transform="rotate(120 50 50)" />
      </g>
      <circle cx="50" cy="50" r="8" fill="url(#mvdV)" />
    </>
  ),
  robot: (
    <>
      <rect x="18" y="30" width="64" height="50" rx="16" fill="url(#mvdB)" />
      <rect x="28" y="42" width="44" height="22" rx="11" fill="#0B1F5C" />
      <circle cx="40" cy="53" r="5" fill="#67E8F9" />
      <circle cx="60" cy="53" r="5" fill="#67E8F9" />
      <path d="M50 30 V16" stroke="#1D4ED8" strokeWidth="4" />
      <circle cx="50" cy="13" r="5" fill="url(#mvdY)" />
      <rect x="8" y="48" width="10" height="16" rx="5" fill="#1D4ED8" />
      <rect x="82" y="48" width="10" height="16" rx="5" fill="#1D4ED8" />
    </>
  ),
  book: (
    <>
      <path d="M50 28 C38 18 20 18 8 22 V82 C20 78 38 78 50 88Z" fill="url(#mvdR)" />
      <path d="M50 28 C62 18 80 18 92 22 V82 C80 78 62 78 50 88Z" fill="url(#mvdY)" />
      <path d="M50 28 V88" stroke="#fff" strokeWidth="3" />
    </>
  ),
  cap: (
    <>
      <path d="M50 20 L96 40 L50 60 L4 40Z" fill="url(#mvdV)" />
      <path d="M24 50 V70 C36 82 64 82 76 70 V50 L50 62Z" fill="#4C1D95" />
      <path d="M86 44 V70" stroke="#F59E0B" strokeWidth="3" />
      <circle cx="86" cy="74" r="5" fill="url(#mvdY)" />
    </>
  ),
  bulb: (
    <>
      <path d="M50 8 C28 8 18 26 22 42 C25 54 36 60 36 72 H64 C64 60 75 54 78 42 C82 26 72 8 50 8Z" fill="url(#mvdY)" />
      <rect x="38" y="76" width="24" height="8" rx="4" fill="#64748B" />
      <rect x="41" y="86" width="18" height="7" rx="3.5" fill="#64748B" />
      <path d="M42 50 L50 40 L58 50" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  pagoda: (
    <>
      <path d="M50 6 L58 18 H42Z" fill="url(#mvdR)" />
      <path d="M22 34 Q50 14 78 34 Z" fill="url(#mvdR)" />
      <rect x="32" y="34" width="36" height="14" fill="#FDE68A" />
      <path d="M14 56 Q50 34 86 56Z" fill="url(#mvdR)" />
      <rect x="26" y="56" width="48" height="30" fill="#FEF3C7" />
      <rect x="44" y="66" width="12" height="20" rx="6" fill="#B45309" />
    </>
  ),
  shield: (
    <>
      <path d="M50 6 L86 20 V48 C86 72 68 88 50 96 C32 88 14 72 14 48 V20Z" fill="url(#mvdG)" />
      <path d="M34 50 L46 62 L68 38" stroke="#fff" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  heart: <path d="M50 88 C10 60 6 34 22 22 C34 12 46 18 50 30 C54 18 66 12 78 22 C94 34 90 60 50 88Z" fill="url(#mvdR)" />,
  camera: (
    <>
      <rect x="8" y="28" width="84" height="56" rx="14" fill="url(#mvdV)" />
      <rect x="30" y="18" width="24" height="14" rx="5" fill="#6D28D9" />
      <circle cx="52" cy="56" r="18" fill="#fff" />
      <circle cx="52" cy="56" r="11" fill="url(#mvdC)" />
    </>
  ),
  spark: <path d="M50 4 L58 42 L96 50 L58 58 L50 96 L42 58 L4 50 L42 42Z" fill="url(#mvdY)" />,
  leaf: (
    <>
      <path d="M10 90 C10 40 40 10 92 8 C90 60 60 90 10 90Z" fill="url(#mvdG)" />
      <path d="M14 86 C40 60 60 40 86 14" stroke="#fff" strokeWidth="3" fill="none" />
    </>
  ),
  bus: (
    <>
      <rect x="8" y="20" width="84" height="56" rx="14" fill="url(#mvdY)" />
      <rect x="16" y="30" width="20" height="18" rx="4" fill="#fff" />
      <rect x="40" y="30" width="20" height="18" rx="4" fill="#fff" />
      <rect x="64" y="30" width="20" height="18" rx="4" fill="#fff" />
      <circle cx="28" cy="78" r="9" fill="#334155" />
      <circle cx="72" cy="78" r="9" fill="#334155" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type DecoName = keyof typeof ICONS

export type DecoSpec = {
  name: DecoName
  /** Vị trí kiểu CSS, vd { right: '4%', top: 40 }. */
  pos: Pick<CSSProperties, 'top' | 'bottom' | 'left' | 'right'>
  /** Cỡ trên máy tính (px); điện thoại thu còn khoảng 45%. */
  size: number
  rotate?: number
  delay?: number
  /** Ẩn trên điện thoại. */
  desktopOnly?: boolean
}

export function Deco({ name, pos, size, rotate = 0, delay = 0, desktopOnly }: DecoSpec) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute z-0 [--s:0.45] md:[--s:1]', desktopOnly && 'hidden md:block')}
      style={{ ...pos, width: `calc(${size}px * var(--s))`, height: `calc(${size}px * var(--s))`, transform: `rotate(${rotate}deg)` }}
    >
      <div className="animate-float size-full" style={{ animationDelay: `${delay}s` }}>
        <svg
          viewBox="-10 -10 120 120"
          className="size-full drop-shadow-[0_10px_14px_rgba(2,6,23,0.18)]"
          focusable="false"
        >
          {ICONS[name]}
        </svg>
      </div>
    </div>
  )
}

export function DecoDots({ color, pos }: { color: string; pos: DecoSpec['pos'] }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute z-0 hidden size-28 opacity-80 md:block" style={pos}>
      {[10, 28, 46, 64, 82].flatMap((x) => [10, 28, 46, 64, 82].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill={color} />))}
    </svg>
  )
}

export function DecoSet({ show, items, dots }: { show: boolean; items: DecoSpec[]; dots?: { color: string; pos: DecoSpec['pos'] } }) {
  if (!show) return null
  return (
    <>
      {items.map((d, i) => (
        <Deco key={`${d.name}-${i}`} {...d} />
      ))}
      {dots && <DecoDots {...dots} />}
    </>
  )
}
