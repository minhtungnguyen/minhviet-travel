import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { PIPELINE_GUIDE_CMS_KEY, type PipelineGuideContent } from '@/lib/pipelines/guide-content'

/** Published "Hướng dẫn quy trình (Admin)" text, or the code defaults. Never throws. */
export async function getPipelineGuide(): Promise<PipelineGuideContent> {
  return (await getCmsPageContent(PIPELINE_GUIDE_CMS_KEY)) as PipelineGuideContent
}
