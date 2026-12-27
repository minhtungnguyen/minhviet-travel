import type { Availability, ChangeKind, ComboComponent, ComboStatus } from '@/lib/scheduled-combos/schema'

/** Admin wording only. What visitors read comes from the CMS page `combo-co-lich`. */
export const COMBO_STATUS: Record<ComboStatus, { label: string; className: string }> = {
  DRAFT: { label: 'Bản nháp', className: 'bg-secondary text-foreground' },
  PUBLISHED: { label: 'Đang hiển thị', className: 'bg-emerald-100 text-emerald-800' },
  ARCHIVED: { label: 'Ngừng bán', className: 'bg-red-100 text-red-800' },
}
export const COMPONENT_LABELS: Record<ComboComponent, string> = {
  FLIGHT: 'Vé máy bay',
  HOTEL: 'Khách sạn',
  TICKET: 'Vé vui chơi',
  TRANSFER: 'Xe đưa đón',
  MEAL: 'Ăn uống',
  TOUR: 'Tour tham quan',
  CRUISE: 'Du thuyền',
}
export const AVAILABILITY_LABELS: Record<Availability, string> = { OPEN: 'Còn chỗ', LIMITED: 'Sắp hết', FULL: 'Hết chỗ', ASK: 'Chưa rõ' }
export const CHANGE_LABELS: Record<ChangeKind, { label: string; className: string }> = {
  NEW: { label: 'Ngày mới', className: 'bg-emerald-100 text-emerald-800' },
  PRICE: { label: 'Đổi giá', className: 'bg-amber-100 text-amber-900' },
  SEATS: { label: 'Đổi số chỗ', className: 'bg-sky-100 text-sky-900' },
  TIME: { label: 'Đổi giờ bay', className: 'bg-violet-100 text-violet-900' },
  REOPEN: { label: 'Mở bán lại', className: 'bg-emerald-100 text-emerald-800' },
  MISSING: { label: 'File không còn', className: 'bg-red-100 text-red-800' },
}
export const fullDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
export const moment = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })
export const INPUT = 'w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm disabled:opacity-60'
export const PRIMARY = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep disabled:opacity-50'
export const SECONDARY = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50'
export const CARD = 'space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5'
