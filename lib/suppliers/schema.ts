import { z } from 'zod'
import { SUPPLIER_CODE_PATTERN } from '@/lib/group-tours/pricing'
import { CATEGORY_KEY_PATTERN } from '@/lib/suppliers/groups'
import type { SupplierContact } from '@/lib/suppliers/contacts-terms'

/**
 * Nhà cung cấp NỘI BỘ (migration 0052 `suppliers`, owner 14/12/2026).
 * Never public: different from `partners` (logos on the website).
 */
export const SUPPLIER_RELATION_LABELS = { DIRECT: 'Ký trực tiếp', AGENT: 'Đại lý cấp 1' } as const

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined))

export const supplierInputSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(SUPPLIER_CODE_PATTERN, 'Ký hiệu gồm 2–10 chữ in hoa hoặc số, không dấu, vd DSV')),
  fullName: z.string().trim().min(2, 'Nhập tên đầy đủ').max(200),
  // Chuẩn hóa 15/12/2026: tên giao dịch dùng ở mọi màn hình nội bộ ("DSV · Di Sản Việt").
  shortName: z.string().trim().min(2, 'Nhập tên ngắn (tên giao dịch), vd Di Sản Việt').max(80),
  // Mã số thuế: 10 số, hoặc 10 số + "-" + 3 số (chi nhánh). Không trùng.
  taxCode: z
    .string()
    .trim()
    .max(14)
    .optional()
    .transform((value) => (value ? value.replace(/\s+/g, '') : undefined))
    .pipe(z.string().regex(/^[0-9]{10}(-[0-9]{3})?$/, 'Mã số thuế gồm 10 số (chi nhánh thêm -xxx)').optional()),
  /** Keys of supplier_categories (lib/suppliers/groups.ts). */
  serviceTypes: z.array(z.string().regex(CATEGORY_KEY_PATTERN)).max(20).default([]),
  // Migration 0065.
  address: optionalText(300),
  provinceCode: optionalText(10),
  serviceCountries: z.array(z.string().regex(/^[A-Z]{2}$/)).max(60, 'Chọn tối đa 60 nước').default([]),
  serviceProvinces: z.array(z.string().max(10)).max(40).default([]),
  relation: z
    .enum(['DIRECT', 'AGENT', ''])
    .optional()
    .transform((value) => (value ? value : undefined)),
  brandGroup: optionalText(120),
  promoRequirements: optionalText(2000),
  phone: optionalText(40),
  email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => (value ? value : undefined))
    .pipe(z.string().email('Email chưa đúng').optional()),
  website: optionalText(300),
  directorName: optionalText(120),
  contactName: optionalText(120),
  contactPhone: optionalText(40),
  contactEmail: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => (value ? value : undefined))
    .pipe(z.string().email('Email đầu mối chưa đúng').optional()),
  note: optionalText(4000),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
})
export type SupplierInput = z.infer<typeof supplierInputSchema>

export type Supplier = Omit<SupplierInput, 'shortName' | 'serviceCountries' | 'serviceProvinces'> & {
  serviceCountries?: string[]
  serviceProvinces?: string[]
  /** Contacts in use (migration 0065). */
  contacts?: SupplierContact[]
  /** Names shown and searched: groups, own province, places served. Filled by describeSupplier(). */
  groupNames?: string[]
  provinceName?: string
  areaNames?: string[]
  /** Old province names and well-known places of those areas, for the search box only. */
  areaAliases?: string[]
  id: string
  /** Optional on rows saved before 15/12/2026 (DSV until seed 0054). */
  shortName?: string
  updatedAt?: string
  tourCount?: number
  /** Hotels whose main supplier this is (migration 0054). */
  hotelCount?: number
  cruiseCount?: number
  /** Combo du lịch (migration 0057). */
  comboCount?: number
  /** Names of those products, for the search box. */
  productNames?: string[]
}

/** "DSV · Di Sản Việt": one way to name a supplier on every Admin screen. */
export function supplierLabel(s: { code: string; shortName?: string | null; fullName?: string }) {
  return `${s.code} · ${s.shortName || s.fullName || ''}`.trim()
}
