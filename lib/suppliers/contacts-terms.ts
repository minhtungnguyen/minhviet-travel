import { z } from 'zod'
import { CATEGORY_KEY_PATTERN } from '@/lib/suppliers/groups'

/** Đầu mối và điều kiện theo mảng của nhà cung cấp (migration 0065). Client-safe, no I/O. */
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined)

const wholeNumber = (max: number, message: string) =>
  z
    .union([z.literal(''), z.coerce.number({ error: message }).int(message).min(0, message).max(max, message)])
    .optional()
    .transform((value) => (value === '' ? undefined : value))

export const CONTACT_ROLES = ['Kinh doanh', 'Đặt chỗ', 'Điều hành', 'Điều hành xe', 'Kế toán', 'Trực khẩn cấp 24/7', 'Giám đốc'] as const

export const supplierContactSchema = z
  .object({
    name: text(120),
    roleTitle: text(80),
    /** Empty = every group. */
    serviceTypes: z.array(z.string().regex(CATEGORY_KEY_PATTERN)).max(20).default([]),
    phone: text(40),
    zalo: text(200),
    email: text(200).pipe(z.string().email('Email đầu mối chưa đúng').optional()),
    note: text(500),
    isPrimary: z.boolean().default(false),
  })
  .refine((c) => c.name || c.phone || c.zalo || c.email, 'Nhập ít nhất tên, số điện thoại, Zalo hoặc email')
export type SupplierContactInput = z.infer<typeof supplierContactSchema>
export type SupplierContact = SupplierContactInput & { id: string; supplierId: string; archived: boolean }

export const supplierTermsSchema = z.object({
  categoryKey: z.string().regex(CATEGORY_KEY_PATTERN),
  depositPercent: wholeNumber(100, 'Tiền cọc là số từ 0 đến 100 (%)'),
  balanceDaysBefore: wholeNumber(365, 'Số ngày trả đủ là số từ 0 đến 365'),
  depositNote: text(1000),
  cancellation: text(3000),
  confirmHours: wholeNumber(720, 'Số giờ xác nhận là số từ 0 đến 720'),
  bookingChannel: text(300),
  note: text(2000),
  checkedOn: text(10).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày kiểm tra chưa đúng').optional()),
})
export type SupplierTermsInput = z.infer<typeof supplierTermsSchema>
export type SupplierTerms = SupplierTermsInput

export function depositLine(t: Pick<SupplierTerms, 'depositPercent' | 'balanceDaysBefore'>): string {
  return [
    t.depositPercent === undefined ? '' : t.depositPercent === 0 ? 'Không cần cọc' : `Cọc ${t.depositPercent}%`,
    t.balanceDaysBefore === undefined ? '' : `trả đủ trước ${t.balanceDaysBefore} ngày`,
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/^t/, 'T')
}

export const confirmLine = (hours?: number) => (hours === undefined ? '' : hours === 0 ? 'Xác nhận ngay' : `Trong ${hours} giờ`)

/** Zalo box holds a number or a link; empty = the phone number. */
export function zaloHref(c: Pick<SupplierContact, 'zalo' | 'phone'>): string | null {
  const value = c.zalo || c.phone || ''
  if (/^https:\/\/(www\.)?zalo\.me\//i.test(value)) return value
  const digits = value.match(/\+?\d[\d\s.()-]{6,}\d/)?.[0].replace(/\D/g, '')
  return digits ? `https://zalo.me/${digits.replace(/^84/, '0')}` : null
}
