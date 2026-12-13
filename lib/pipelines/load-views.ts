import 'server-only'
import type { ActorContext } from '@/shared/auth/guards'
import { AI_IMPORT_PIPELINE, CONTENT_PIPELINE } from '@/lib/pipelines/definitions'
import { buildPipelineView } from '@/lib/pipelines/evaluate'
import { aiImportGuide, contentGuide } from '@/lib/pipelines/guide-content'
import { getPipelineGuide } from '@/lib/pipelines/get-guide'
import { AI_IMPORT_HISTORY_ACTIONS, CONTENT_HISTORY_ACTIONS, lastAt, toHistoryEntries } from '@/lib/pipelines/history-labels'
import { readPipelineHistory } from '@/modules/pipelines/infrastructure/pipeline-history'
import type { PipelineView } from '@/lib/pipelines/types'

/**
 * Server-side assembly of a Pipeline card. Callers pass an item they have
 * ALREADY read through the session client (so RLS + permissions allowed
 * it); only then is the step history read (admin-client exception #6).
 */

/** Step → audit action that marks entering it (for the deadline). */
const CONTENT_ENTERED: Record<string, string> = {
  IN_REVIEW: 'content.article.in_review',
  APPROVED: 'content.article.approved',
}

export async function loadContentPipelineView(
  actor: ActorContext,
  article: { id: string; status: string; createdBy?: string | null },
): Promise<PipelineView> {
  const [{ rows, names }, guide] = await Promise.all([
    readPipelineHistory('content_article', article.id, Object.keys(CONTENT_HISTORY_ACTIONS), [article.createdBy]),
    getPipelineGuide(),
  ])
  const entered = CONTENT_ENTERED[article.status]
  return buildPipelineView(CONTENT_PIPELINE, article.status, actor, {
    createdBy: article.createdBy,
    holderName: article.createdBy ? names.get(article.createdBy) ?? null : null,
    enteredStepAt: entered ? lastAt(rows, entered) : null,
    history: toHistoryEntries(rows, CONTENT_HISTORY_ACTIONS, names),
    guide: contentGuide(guide),
  })
}

export async function loadAiImportPipelineView(
  actor: ActorContext,
  job: { id: string; status: string; createdBy: string; finishedAt: string },
): Promise<PipelineView> {
  const [{ rows, names }, guide] = await Promise.all([
    readPipelineHistory('ai_import_job', job.id, Object.keys(AI_IMPORT_HISTORY_ACTIONS), [job.createdBy]),
    getPipelineGuide(),
  ])
  return buildPipelineView(AI_IMPORT_PIPELINE, job.status, actor, {
    createdBy: job.createdBy || null,
    holderName: job.createdBy ? names.get(job.createdBy) ?? null : null,
    enteredStepAt: job.status === 'ready' ? job.finishedAt || null : null,
    history: toHistoryEntries(rows, AI_IMPORT_HISTORY_ACTIONS, names),
    guide: aiImportGuide(guide),
  })
}
