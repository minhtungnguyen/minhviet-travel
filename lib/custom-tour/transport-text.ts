import { TRANSPORT_LABELS } from '@/lib/group-tours/derive'

/**
 * "Phương tiện" of a tour thiết kế riêng is one free-text line ("Xe du lịch
 * 16–45 chỗ, du thuyền"). These helpers let the editor add a standard vehicle
 * name to it without touching what staff already typed.
 */
const norm = (s: string) => s.normalize('NFC').trim().toLowerCase().replace(/ca nô/g, 'cano')
/** Longest first, so "tàu hỏa cao tốc" is not read as "tàu hỏa". */
const LABELS = Object.values(TRANSPORT_LABELS).map(norm).sort((a, b) => b.length - a.length)

export function hasTransport(text: string, label: string): boolean {
  return text.split(/[,;]/).some((part) => LABELS.find((l) => norm(part).startsWith(l)) === norm(label))
}

export function addTransport(text: string, label: string): string {
  if (hasTransport(text, label)) return text
  const current = text.trim().replace(/[,;]+$/, '')
  return current ? `${current}, ${label.charAt(0).toLowerCase()}${label.slice(1)}` : label
}
