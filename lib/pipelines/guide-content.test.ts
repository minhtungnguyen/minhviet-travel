import { describe, expect, it } from 'vitest'
import { aiImportGuide, contentGuide, pipelineGuideContentSchema, pipelineGuideContentSeed } from '@/lib/pipelines/guide-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'

describe('Hướng dẫn quy trình (CMS)', () => {
  it('seed is valid and registered as an editable page', () => {
    expect(pipelineGuideContentSchema.safeParse(pipelineGuideContentSeed).success).toBe(true)
    expect(CMS_PAGES['huong-dan-quy-trinh'].schema.safeParse(CMS_PAGES['huong-dan-quy-trinh'].seed).success).toBe(true)
  })

  it('maps CMS fields back to step keys', () => {
    const edited = structuredClone(pipelineGuideContentSeed)
    edited.noiDung.choDuyet.nextText = 'Duyệt trước 17h'
    expect(contentGuide(edited).IN_REVIEW.next).toBe('Duyệt trước 17h')
    expect(contentGuide(edited).DRAFT.guide?.length).toBeGreaterThan(0)
    expect(Object.keys(aiImportGuide(edited)).sort()).toEqual(['failed', 'imported', 'ready'])
  })
})
