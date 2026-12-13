import { z } from 'zod'
import { AI_IMPORT_PIPELINE, CONTENT_PIPELINE } from '@/lib/pipelines/definitions'
import type { GuideOverride } from '@/lib/pipelines/evaluate'
import type { PipelineDefinition } from '@/lib/pipelines/types'

/**
 * "Hướng dẫn quy trình (Admin)": the "Việc tiếp theo" line and the
 * "Hướng dẫn bước này" checklist of each pipeline step, edited in Admin →
 * Nội dung trang like any other page (CMS rule: no text is hard-coded).
 * One CMS page key, no database change. The seed is the default text in
 * lib/pipelines/definitions.ts.
 */

export const PIPELINE_GUIDE_CMS_KEY = 'huong-dan-quy-trinh'

const stepSchema = z.object({
  nextText: z.string().trim().min(1, 'Cần nhập chữ').max(300),
  guide: z.array(z.string().trim().min(1).max(200)).max(12),
})

/** CMS field → step key of the pipeline. */
const CONTENT_FIELDS = { nhap: 'DRAFT', choDuyet: 'IN_REVIEW', daDuyet: 'APPROVED', henGio: 'SCHEDULED', daDang: 'PUBLISHED' } as const
const AI_IMPORT_FIELDS = { choDuyet: 'ready', loi: 'failed', daNhap: 'imported' } as const

export const pipelineGuideContentSchema = z.object({
  noiDung: z.object({ nhap: stepSchema, choDuyet: stepSchema, daDuyet: stepSchema, henGio: stepSchema, daDang: stepSchema }),
  nhapAi: z.object({ choDuyet: stepSchema, loi: stepSchema, daNhap: stepSchema }),
})
export type PipelineGuideContent = z.infer<typeof pipelineGuideContentSchema>

function seedSteps<F extends Record<string, string>>(def: PipelineDefinition, fields: F) {
  const out = {} as Record<keyof F, z.infer<typeof stepSchema>>
  for (const [field, stepKey] of Object.entries(fields) as [keyof F, string][]) {
    const step = def.steps.find((s) => s.key === stepKey)
    out[field] = { nextText: step?.next ?? '', guide: step?.guide ?? [] }
  }
  return out
}

export const pipelineGuideContentSeed: PipelineGuideContent = {
  noiDung: seedSteps(CONTENT_PIPELINE, CONTENT_FIELDS),
  nhapAi: seedSteps(AI_IMPORT_PIPELINE, AI_IMPORT_FIELDS),
}

export const pipelineGuideSectionLabels: Record<keyof PipelineGuideContent, string> = {
  noiDung: 'Bài viết (Tin tức, Ưu đãi): việc tiếp theo và hướng dẫn từng bước',
  nhapAi: 'Nhập bằng AI: việc tiếp theo và hướng dẫn từng bước',
}

/** Labels for the Admin form (components/admin/content-editor/schema-form.tsx PATH_LABELS). */
export const PIPELINE_GUIDE_PATH_LABELS: [string, string][] = [
  ['nextText', 'Việc tiếp theo'],
  ['guide', 'Hướng dẫn bước này (mỗi dòng một ý)'],
  ['noiDung.nhap', 'Bước Nháp'],
  ['noiDung.choDuyet', 'Bước Chờ duyệt'],
  ['noiDung.daDuyet', 'Bước Đã duyệt'],
  ['noiDung.henGio', 'Bước Hẹn giờ đăng'],
  ['noiDung.daDang', 'Bước Đã đăng'],
  ['nhapAi.choDuyet', 'Bước Chờ duyệt'],
  ['nhapAi.loi', 'Bước Lỗi'],
  ['nhapAi.daNhap', 'Bước Đã nhập (nháp)'],
]

function toOverrides(section: Record<string, z.infer<typeof stepSchema>>, fields: Record<string, string>): Record<string, GuideOverride> {
  const out: Record<string, GuideOverride> = {}
  for (const [field, stepKey] of Object.entries(fields)) {
    const value = section[field]
    if (value) out[stepKey] = { next: value.nextText, guide: value.guide }
  }
  return out
}

/** Step-keyed overrides for buildPipelineView(). */
export function contentGuide(content: PipelineGuideContent): Record<string, GuideOverride> {
  return toOverrides(content.noiDung, CONTENT_FIELDS)
}

export function aiImportGuide(content: PipelineGuideContent): Record<string, GuideOverride> {
  return toOverrides(content.nhapAi, AI_IMPORT_FIELDS)
}
