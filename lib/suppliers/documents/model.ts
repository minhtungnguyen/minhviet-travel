import { z } from 'zod'

/**
 * Hồ sơ làm việc của nhà cung cấp (migration 0054 `supplier_documents`,
 * owner 15/12/2026). Pure data + helpers (no Supabase), shared by the
 * server and the Admin screen.
 *
 * Ngăn khóa (TA_RATE, SALES_POLICY, CONTRACT): only supplier.rates.read sees
 * the rows at all (RLS, policies/0036). The rest: supplier.docs.read.
 */
export const SUPPLIER_DOC_KINDS = ['TA_RATE', 'SALES_POLICY', 'CONTRACT', 'LICENSE', 'PHOTO_LINK', 'PROMOTION', 'BROCHURE', 'OTHER'] as const
export type SupplierDocKind = (typeof SUPPLIER_DOC_KINDS)[number]
export const LOCKED_DOC_KINDS: readonly SupplierDocKind[] = ['TA_RATE', 'SALES_POLICY', 'CONTRACT']
export const isLockedKind = (kind: SupplierDocKind) => LOCKED_DOC_KINDS.includes(kind)

export const SUPPLIER_DOC_LABELS: Record<SupplierDocKind, string> = {
  TA_RATE: 'Bảng giá TA',
  SALES_POLICY: 'Chính sách bán hàng',
  CONTRACT: 'Hợp đồng',
  LICENSE: 'Giấy phép',
  PHOTO_LINK: 'Ảnh (Google Drive)',
  PROMOTION: 'Khuyến mại',
  BROCHURE: 'Tài liệu giới thiệu',
  OTHER: 'Khác',
}

/** Days before the end date when a document shows "Sắp hết hạn". */
export const EXPIRY_WARN_DAYS: Partial<Record<SupplierDocKind, number>> = { TA_RATE: 30, SALES_POLICY: 30, CONTRACT: 30, LICENSE: 60, PROMOTION: 7 }

/** Files kept in the locked bucket: rate sheets, contracts, brochures. */
export const SUPPLIER_DOC_MAX_BYTES = 25 * 1024 * 1024
export const SUPPLIER_DOC_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  csv: 'text/csv',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}
export const fileExtension = (name: string) => name.toLowerCase().split('.').pop() ?? ''
export const isAllowedDocFile = (name: string) => fileExtension(name) in SUPPLIER_DOC_MIME

const isoDate = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày chưa đúng (yyyy-mm-dd)').optional())

const link = z.object({
  label: z.string().trim().max(80).default(''),
  url: z
    .string()
    .trim()
    .max(1000)
    .regex(/^https?:\/\/\S+$/i, 'Link phải bắt đầu bằng https://'),
})

export const supplierDocInputSchema = z
  .object({
    kind: z.enum(SUPPLIER_DOC_KINDS),
    title: z.string().trim().min(2, 'Nhập tiêu đề tài liệu').max(200),
    content: z
      .string()
      .trim()
      .max(8000)
      .optional()
      .transform((value) => (value ? value : undefined)),
    links: z.array(link).max(10, 'Tối đa 10 link').default([]),
    showroomItemId: z
      .string()
      .uuid()
      .optional()
      .or(z.literal('').transform(() => undefined)),
    validFrom: isoDate,
    validTo: isoDate,
    stayFrom: isoDate,
    stayTo: isoDate,
    newBookingsOnly: z.boolean().default(false),
    minNights: z.coerce.number().int().min(1).max(60).optional().or(z.literal('').transform(() => undefined)),
  })
  .superRefine((value, ctx) => {
    if (value.validFrom && value.validTo && value.validTo < value.validFrom) {
      ctx.addIssue({ code: 'custom', path: ['validTo'], message: 'Ngày hết hạn phải sau ngày bắt đầu' })
    }
    if (value.stayFrom && value.stayTo && value.stayTo < value.stayFrom) {
      ctx.addIssue({ code: 'custom', path: ['stayTo'], message: 'Ngày ở "đến" phải sau ngày ở "từ"' })
    }
  })
export type SupplierDocInput = z.infer<typeof supplierDocInputSchema>

export type SupplierDoc = Omit<SupplierDocInput, 'minNights' | 'content'> & {
  content?: string
  id: string
  supplierId: string
  minNights?: number
  status: 'ACTIVE' | 'ARCHIVED'
  file?: { name: string; size?: number; mime?: string }
  updatedAt?: string
  createdAt?: string
}

export type DocTiming = 'ARCHIVED' | 'NO_TERM' | 'UPCOMING' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED'
export const DOC_TIMING_LABELS: Record<DocTiming, string> = {
  ARCHIVED: 'Đã lưu trữ',
  NO_TERM: 'Không thời hạn',
  UPCOMING: 'Sắp tới',
  ACTIVE: 'Đang áp dụng',
  EXPIRING: 'Sắp hết hạn',
  EXPIRED: 'Hết hạn',
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

/** Status worked out from the dates; `today` = yyyy-mm-dd in Vietnam time. */
export function docTiming(doc: Pick<SupplierDoc, 'kind' | 'status' | 'validFrom' | 'validTo'>, today: string): DocTiming {
  if (doc.status === 'ARCHIVED') return 'ARCHIVED'
  if (!doc.validFrom && !doc.validTo) return 'NO_TERM'
  if (doc.validFrom && today < doc.validFrom) return 'UPCOMING'
  if (doc.validTo && today > doc.validTo) return 'EXPIRED'
  const warn = EXPIRY_WARN_DAYS[doc.kind]
  if (doc.validTo && warn !== undefined && daysBetween(today, doc.validTo) <= warn) return 'EXPIRING'
  return 'ACTIVE'
}

export type DocReminder = { docId: string; supplierId: string; text: string; tone: 'warn' | 'danger' }

/**
 * "Nhắc việc": rate sheets / contracts / licences ending (or ended) with no newer one of
 * the same kind for the same hotel, and promotions about to end.
 */
export function docReminders(docs: SupplierDoc[], today: string): DocReminder[] {
  const out: DocReminder[] = []
  for (const doc of docs) {
    const timing = docTiming(doc, today)
    if (timing !== 'EXPIRING' && timing !== 'EXPIRED') continue
    if (doc.kind === 'PROMOTION') {
      if (timing === 'EXPIRING') out.push({ docId: doc.id, supplierId: doc.supplierId, tone: 'warn', text: `Khuyến mại "${doc.title}" hết hạn ${formatVnDate(doc.validTo)}` })
      continue
    }
    if (!isLockedKind(doc.kind) && doc.kind !== 'LICENSE') continue
    const replaced = docs.some(
      (other) =>
        other.id !== doc.id &&
        other.status === 'ACTIVE' &&
        other.kind === doc.kind &&
        other.supplierId === doc.supplierId &&
        (other.showroomItemId ?? null) === (doc.showroomItemId ?? null) &&
        (!other.validTo || (doc.validTo !== undefined && other.validTo > doc.validTo)),
    )
    if (replaced) continue
    out.push({
      docId: doc.id,
      supplierId: doc.supplierId,
      tone: timing === 'EXPIRED' ? 'danger' : 'warn',
      text:
        timing === 'EXPIRED'
          ? `${SUPPLIER_DOC_LABELS[doc.kind]} "${doc.title}" đã hết hạn ${formatVnDate(doc.validTo)}, chưa có bản mới: hỏi nhà cung cấp`
          : `${SUPPLIER_DOC_LABELS[doc.kind]} "${doc.title}" hết hạn ${formatVnDate(doc.validTo)}, chưa có bản mới`,
    })
  }
  return out
}

export function formatVnDate(iso?: string) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** Drive / Docs links get a friendly name when staff leave the label empty. */
export function linkName(url: string, label?: string) {
  if (label) return label
  if (/drive\.google\.com\/drive\/folders/i.test(url)) return 'Thư mục Google Drive'
  if (/docs\.google\.com\/document/i.test(url)) return 'Google Docs'
  if (/docs\.google\.com\/spreadsheets/i.test(url)) return 'Google Sheets'
  if (/drive\.google\.com/i.test(url)) return 'Google Drive'
  return url.replace(/^https?:\/\//i, '').slice(0, 40)
}

/** Storage path inside bucket supplier-private (policies/0036 checks the prefix). */
export function supplierFilePath(supplierId: string, kind: SupplierDocKind, fileName: string, now = new Date()) {
  const stamp = now.toISOString().slice(0, 10).replace(/-/g, '')
  const random = globalThis.crypto.randomUUID()
  const safe =
    fileName
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(-120) || 'file'
  return `suppliers/${supplierId}/${isLockedKind(kind) ? 'locked' : 'general'}/${stamp}-${random}-${safe}`
}

/**
 * "Tạo bài Ưu đãi trên web" from a supplier promotion: only names, dates and
 * conditions are carried over (vn-local "yyyy-mm-ddThh:mm" for the deal
 * form). The promotion text is NOT copied: it may hold net prices or
 * commission; the editor writes the public text.
 */
export type DealPrefill = { title: string; startsAt: string; endsAt: string; travelPeriod: string; conditions: string[] }

export function promotionToDealPrefill(doc: Pick<SupplierDoc, 'title' | 'validFrom' | 'validTo' | 'stayFrom' | 'stayTo' | 'newBookingsOnly' | 'minNights'>): DealPrefill {
  const stay = doc.stayFrom || doc.stayTo ? `${formatVnDate(doc.stayFrom) || '…'} – ${formatVnDate(doc.stayTo) || '…'}` : ''
  return {
    title: doc.title,
    startsAt: doc.validFrom ? `${doc.validFrom}T00:00` : '',
    endsAt: doc.validTo ? `${doc.validTo}T23:59` : '',
    travelPeriod: stay,
    conditions: [doc.newBookingsOnly ? 'Chỉ áp dụng cho đặt phòng mới' : '', doc.minNights ? `Ở tối thiểu ${doc.minNights} đêm` : ''].filter(Boolean),
  }
}
