import { z } from 'zod'
import { SUPPLIER_CODE_PATTERN } from '@/lib/group-tours/pricing'

/**
 * Nhà cung cấp NỘI BỘ (migration 0052 `suppliers`, owner 14/12/2026).
 * Never public: different from `partners` (logos on the website).
 */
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
  shortName: optionalText(80),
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

export type Supplier = SupplierInput & { id: string; updatedAt?: string; tourCount?: number }
