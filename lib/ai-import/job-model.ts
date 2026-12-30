import { z } from 'zod'
import { aiExtractionSchema, type AiExtraction } from '@/lib/ai-import/group-tours/ai-schema'
import type { ImportFlag, SourceText, TourMatch } from '@/lib/ai-import/group-tours/checks'
import type { ImportTour } from '@/lib/group-tours/import-format'
import { decodeJobError, type ClassifiedAiError } from '@/lib/ai-import/errors'
import { aiHotelExtractionSchema, type AiHotelExtraction } from '@/lib/ai-import/hotels/ai-schema'
import type { HotelChecks } from '@/lib/ai-import/hotels/checks'
import { aiProgramExtractionSchema, type AiProgramExtraction } from '@/lib/ai-import/custom-tours/ai-schema'
import type { ProgramChecks } from '@/lib/ai-import/custom-tours/checks'
import { aiStudentExtractionSchema, type AiStudentExtraction } from '@/lib/ai-import/student-tours/ai-schema'
import type { StudentChecks } from '@/lib/ai-import/student-tours/checks'

/** Shapes of one ai_import_jobs row as the app uses it (client-safe: no server imports). */

export const AI_JOB_STATUSES = ['queued', 'processing', 'ready', 'failed', 'imported', 'rejected'] as const
export type AiJobStatus = (typeof AI_JOB_STATUSES)[number]

export const AI_JOB_STATUS_LABEL: Record<AiJobStatus, string> = {
  queued: 'Đang chờ đọc',
  processing: 'AI đang đọc',
  ready: 'Chờ duyệt',
  failed: 'Lỗi',
  imported: 'Đã nhập (nháp)',
  rejected: 'Đã từ chối',
}

/** What one job reads: tour ghép (R1/R2), Khách sạn & Resort (migration 0055) or programmes designed for one group (migration 0079) or one school (migration 0081). */
export const AI_PRODUCT_TYPES = ['group_tour', 'custom_tour', 'student_tour', 'hotel'] as const
export type AiProductType = (typeof AI_PRODUCT_TYPES)[number]
export const AI_PRODUCT_LABEL: Record<AiProductType, string> = { group_tour: 'Tour ghép', custom_tour: 'Tour thiết kế riêng', student_tour: 'Tour học sinh', hotel: 'Khách sạn & Resort' }
export const toProductType = (value: unknown): AiProductType => AI_PRODUCT_TYPES.find((t) => t === value) ?? 'group_tour'

export const markupRuleSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('none') }),
  z.object({ mode: z.literal('fixed'), amount: z.number().int().min(0).max(100_000_000) }),
  z.object({ mode: z.literal('by_days'), table: z.record(z.string(), z.number().int().min(0).max(100_000_000)) }),
])

/** Sent from a row of a supplier's table (Admin → Nhà cung cấp). Retail prices only: people without cost rights read jobs too. */
export const importSourceSchema = z.object({
  supplierId: z.string().uuid(),
  supplierNames: z.array(z.string().max(200)).max(5).default([]),
  priceSheetId: z.string().uuid(),
  programKey: z.string().max(500),
  programTab: z.string().max(200).optional(),
  programName: z.string().max(500),
  link: z.string().max(500),
  departures: z.array(z.object({ date: z.string(), price: z.number().optional() })).max(400).default([]),
})
export type ImportSource = z.infer<typeof importSourceSchema>

export const jobOptionsSchema = z.object({
  marketHint: z.enum(['INTERNATIONAL', 'DOMESTIC']).optional(),
  staffNote: z.string().max(1000).optional(),
  hiddenNames: z.array(z.string().max(120)).max(30).default([]),
  markup: markupRuleSchema.default({ mode: 'none' }),
  /** Flag keys the reviewer ticked "đã đối chiếu". */
  acknowledged: z.array(z.string().max(600)).max(500).default([]),
  /** Hotels (owner Q1 15/12/2026): the hotel's official page, read with the files. */
  websiteUrl: z.string().max(500).optional(),
  source: importSourceSchema.optional().catch(undefined),
})
export type JobOptions = z.infer<typeof jobOptionsSchema>

/** sha256 (hex) is stored from R1 on, to warn about the same file uploaded twice; older rows have none. */
export type SourceFileRef = { name: string; size: number; mime: string; path: string; sha256?: string }

export type JobChecks = {
  flags: ImportFlag[]
  matches: TourMatch[]
  quoteCheck: 'text' | 'partial' | 'none'
  tours: ImportTour[]
  rawTours: Record<string, unknown>[]
  checkedAt: string
}

export type AiImportJob = {
  id: string
  productType: AiProductType
  status: AiJobStatus
  sourceFiles: SourceFileRef[]
  options: JobOptions
  sourceTexts: SourceText[]
  extraction: AiExtraction | null
  reviewedExtraction: AiExtraction | null
  checks: JobChecks | null
  /** Hotel jobs only (tour fields above stay null). */
  hotelExtraction: AiHotelExtraction | null
  hotelReviewed: AiHotelExtraction | null
  hotelChecks: HotelChecks | null
  /** Programmes designed for one group. The reviewer's version lives in programChecks.rawItems. */
  programExtraction: AiProgramExtraction | null
  programChecks: ProgramChecks | null
  /** Programmes of one school. The reviewer's version lives in studentChecks.rawItems. */
  studentExtraction: AiStudentExtraction | null
  studentChecks: StudentChecks | null
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number
  attempts: number
  /** Human message only (the "[group:code]" prefix is stripped). */
  error: string
  /** Group + code of the failure (lib/ai-import/errors.ts); null when there is none. */
  errorInfo: ClassifiedAiError | null
  createdBy: string
  createdAt: string
  updatedAt: string
  startedAt: string
  finishedAt: string
  reviewedBy: string
  reviewedAt: string
  reviewNote: string
  importedTourIds: string[]
}

export const AI_JOB_COLUMNS =
  'id, product_type, status, source_files, options, source_texts, extraction, reviewed_extraction, checks, model, input_tokens, output_tokens, cost_usd, attempts, error, created_by, created_at, updated_at, started_at, finished_at, reviewed_by, reviewed_at, review_note, imported_tour_ids'

const s = (v: unknown) => (typeof v === 'string' ? v : '')
const n = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) : 0)

export function flagKey(flag: ImportFlag) {
  return `${flag.tour ?? '-'}|${flag.field}|${flag.message}`.slice(0, 600)
}

export function rowToJob(r: Record<string, unknown>): AiImportJob | null {
  const status = r.status as AiJobStatus
  if (!AI_JOB_STATUSES.includes(status)) return null
  const options = jobOptionsSchema.safeParse(r.options ?? {})
  const productType = toProductType(r.product_type)
  const isHotel = productType === 'hotel'
  const isTour = productType === 'group_tour'
  const programExtraction = r.extraction && productType === 'custom_tour' ? aiProgramExtractionSchema.safeParse(r.extraction) : null
  const studentExtraction = r.extraction && productType === 'student_tour' ? aiStudentExtractionSchema.safeParse(r.extraction) : null
  const extraction = r.extraction && isTour ? aiExtractionSchema.safeParse(r.extraction) : null
  const reviewed = r.reviewed_extraction && isTour ? aiExtractionSchema.safeParse(r.reviewed_extraction) : null
  const hotelExtraction = r.extraction && isHotel ? aiHotelExtractionSchema.safeParse(r.extraction) : null
  const hotelReviewed = r.reviewed_extraction && isHotel ? aiHotelExtractionSchema.safeParse(r.reviewed_extraction) : null
  const checks = r.checks && typeof r.checks === 'object' ? r.checks : null
  const errorInfo = decodeJobError(s(r.error))
  return {
    id: s(r.id),
    productType,
    status,
    sourceFiles: Array.isArray(r.source_files) ? (r.source_files as SourceFileRef[]) : [],
    options: options.success ? options.data : { hiddenNames: [], markup: { mode: 'none' }, acknowledged: [] },
    sourceTexts: Array.isArray(r.source_texts) ? (r.source_texts as SourceText[]) : [],
    extraction: extraction?.success ? extraction.data : null,
    reviewedExtraction: reviewed?.success ? reviewed.data : null,
    checks: checks && isTour ? (checks as JobChecks) : null,
    hotelExtraction: hotelExtraction?.success ? hotelExtraction.data : null,
    hotelReviewed: hotelReviewed?.success ? hotelReviewed.data : null,
    hotelChecks: checks && isHotel ? (checks as HotelChecks) : null,
    programExtraction: programExtraction?.success ? programExtraction.data : null,
    programChecks: checks && productType === 'custom_tour' ? (checks as ProgramChecks) : null,
    studentExtraction: studentExtraction?.success ? studentExtraction.data : null,
    studentChecks: checks && productType === 'student_tour' ? (checks as StudentChecks) : null,
    model: s(r.model),
    inputTokens: n(r.input_tokens),
    outputTokens: n(r.output_tokens),
    costUsd: n(r.cost_usd),
    attempts: n(r.attempts),
    error: errorInfo?.message ?? '',
    errorInfo,
    createdBy: s(r.created_by),
    createdAt: s(r.created_at),
    updatedAt: s(r.updated_at),
    startedAt: s(r.started_at),
    finishedAt: s(r.finished_at),
    reviewedBy: s(r.reviewed_by),
    reviewedAt: s(r.reviewed_at),
    reviewNote: s(r.review_note),
    importedTourIds: Array.isArray(r.imported_tour_ids) ? (r.imported_tour_ids as string[]) : [],
  }
}

/** YYYY-MM-DD in Việt Nam (UTC+7). */
export function vietnamToday(now = new Date()) {
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10)
}

/** First instant of the current month in Việt Nam, as ISO (for the monthly budget). */
export function vietnamMonthStart(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600_000)
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1) - 7 * 3600_000).toISOString()
}

export function isMissingAiTable(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && (error.code === '42P01' || error.code === 'PGRST205' || /ai_import_jobs/.test(error.message ?? '')))
}
