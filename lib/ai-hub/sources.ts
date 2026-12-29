import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import { budgetState, JOB_LIST_LIMIT, listJobs } from '@/lib/ai-import/jobs'
import { aiMarketingBudget } from '@/lib/ai-marketing/jobs'
import { isProductArea, type ProductArea } from '@/lib/ai-marketing/config'
import { AI_ASSISTANT_CMS_KEY, type AiAssistantContent } from '@/lib/ai-marketing/assistant-content'
import { lastProductTagRun } from '@/lib/product-tags/run'
import { sharedLogReport, sharedLogSpend } from '@/lib/ai-hub/run-log'
import { AI_WORKERS, workerCapUsd, type AiWorkerKey } from '@/lib/ai-hub/registry'
import { minutesBetween } from '@/lib/ai-hub/kpi'
import { allStopped, switchOf, type AiSwitchBoard } from '@/lib/ai-hub/switch-rules'
import { CHAT_READ_TITLE } from '@/lib/leads/chat-paste'
import type { WorkerInput, WorkerReport, WorkerRun, WorkerSpend } from '@/lib/ai-hub/control-room'

/**
 * How the control room reads each AI: one entry per registry key, turning the
 * AI's own table into WorkerRun rows. Read only.
 *  - `report` uses the signed-in person's client, so RLS decides the rows;
 *    null = its table is missing on this database.
 *  - `spend` uses the service role: the shared limit needs the total of every
 *    AI, and it answers one number only.
 */
type Source = {
  report: (client: SupabaseClient) => Promise<WorkerReport | null>
  spend: (admin: SupabaseClient) => Promise<WorkerSpend>
}

const text = (v: unknown) => (typeof v === 'string' ? v : '')
const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Record<string, unknown> | null | undefined

const MARKETING_READ_LIMIT = 600

const SOURCES: Record<AiWorkerKey, Source> = {
  'ai-import': {
    async report(client) {
      const { ready, jobs } = await listJobs(client)
      if (!ready) return null
      const STATE = { queued: 'running', processing: 'running', ready: 'waiting', imported: 'published', rejected: 'closed', failed: 'failed' } as const
      const LOG = { queued: '', processing: '', ready: 'Đọc xong, chờ duyệt', imported: 'Đã nhập', rejected: '', failed: 'Đọc file lỗi' } as const
      return {
        autoRun: true,
        waitedFor: 'chờ duyệt',
        readLimit: JOB_LIST_LIMIT,
        runs: jobs.map((j): WorkerRun => {
          const title = j.sourceFiles[0]?.name ?? 'File không tên'
          return {
            id: j.id,
            product: j.productType === 'custom_tour' || j.productType === 'student_tour' ? 'mice' : j.productType,
            state: STATE[j.status],
            auto: false,
            createdAt: j.createdAt,
            finishedAt: j.finishedAt ?? '',
            costUsd: j.costUsd,
            title,
            log: LOG[j.status] && `${LOG[j.status]}: ${title}`,
            href: `/admin/nhap-ai/${j.id}`,
            waitedMin: j.status === 'imported' || j.status === 'rejected' ? minutesBetween(j.finishedAt, j.reviewedAt) : null,
          }
        }),
      }
    },
    async spend() {
      const b = await budgetState()
      return { spentUsd: b.spent, capUsd: b.budget }
    },
  },

  'ai-marketing': {
    async report(client) {
      const websiteId = cmsWebsiteId()
      const [jobs, topics, assistant] = await Promise.all([
        client
          .from('ai_marketing_jobs')
          .select('id, status, created_by, created_at, finished_at, cost_usd, article_id, topic:ai_marketing_topics(title, product_area), article:content_articles(title, status, published_at, deleted_at)')
          .eq('website_id', websiteId)
          .order('created_at', { ascending: false })
          .limit(MARKETING_READ_LIMIT),
        client.from('ai_marketing_topics').select('product_area, posts_per_week').eq('website_id', websiteId).eq('is_active', true),
        (getCmsPageContent(AI_ASSISTANT_CMS_KEY) as unknown as Promise<AiAssistantContent>).catch(() => null),
      ])
      if (jobs.error) {
        if (jobs.error.code === '42P01' || jobs.error.code === 'PGRST205') return null
        throw new Error(jobs.error.message)
      }
      const perWeek: Partial<Record<ProductArea, number>> = {}
      for (const t of (topics.data ?? []) as { product_area: string; posts_per_week: number }[]) if (isProductArea(t.product_area)) perWeek[t.product_area] = (perWeek[t.product_area] ?? 0) + (Number(t.posts_per_week) || 0)
      return {
        autoRun: assistant?.run.autoRun ?? false,
        // published_at may be the hour a person scheduled, so this is not approval time alone.
        waitedFor: 'đến khi đăng',
        readLimit: MARKETING_READ_LIMIT,
        plan: Object.fromEntries(Object.entries(perWeek).map(([area, n]) => [area, `${n} bài/tuần`])),
        runs: ((jobs.data ?? []) as Record<string, unknown>[]).map((r): WorkerRun => {
          const topic = one(r.topic)
          const found = one(r.article)
          // A draft in the bin waits for nobody.
          const article = found?.deleted_at ? null : found
          const topicTitle = text(topic?.title) || '(chủ đề đã xóa)'
          const title = text(article?.title) || topicTitle
          const status = text(r.status)
          const published = article?.status === 'PUBLISHED'
          const state: WorkerRun['state'] =
            status === 'failed' ? 'failed'
            : status === 'queued' || status === 'processing' ? 'running'
            : status !== 'ready' ? 'closed'
            : published ? 'published'
            : ['DRAFT', 'IN_REVIEW', 'APPROVED'].includes(text(article?.status)) ? 'waiting'
            : 'closed'
          return {
            id: String(r.id),
            product: isProductArea(topic?.product_area) ? topic.product_area : null,
            state,
            auto: r.created_by === null,
            createdAt: String(r.created_at),
            finishedAt: text(r.finished_at),
            costUsd: Number(r.cost_usd) || 0,
            title,
            log:
              status === 'failed' ? `Soạn bài lỗi: ${topicTitle}`
              : status === 'done' ? `Không có tin mới: ${topicTitle}`
              : status === 'ready' ? `Soạn xong${published ? ', đã đăng' : ''}: ${title}`
              : '',
            href: article && r.article_id ? `/admin/tin-tuc/${r.article_id}` : '/admin/ai-hub/truyen-thong',
            waitedMin: published ? minutesBetween(text(r.finished_at), text(article?.published_at)) : null,
            outcome: status === 'done' ? 'none' : status === 'ready' && article?.status === 'ARCHIVED' && article.published_at ? 'used' : undefined,
          }
        }),
      }
    },
    spend: (admin) => aiMarketingBudget(admin, cmsWebsiteId()),
  },

  'ai-sale': {
    async report(client) {
      const [report, sent] = await Promise.all([
        sharedLogReport(client, 'ai-sale', { words: { waiting: 'Soạn xong, chờ gửi khách', published: 'Đã gửi khách', failed: 'Soạn tin lỗi' }, staleHours: 48 }),
        client.from('sales_assist_requests').select('run_id, received_at, sent_at').eq('website_id', cmsWebsiteId()).not('sent_at', 'is', null).order('created_at', { ascending: false }).limit(600),
      ])
      if (!report) return null
      // Reading a chat to fill the Lead form is not a draft: nothing to count as used or not used.
      // From the customer's message to our answer. Somebody who may not read requests gets no time, not a wrong one.
      const waited = new Map(((sent.data ?? []) as { run_id: string | null; received_at: string; sent_at: string }[]).map((r) => [r.run_id, minutesBetween(r.received_at, r.sent_at)]))
      return { ...report, waitedFor: 'trả lời khách', runs: report.runs.map((r) => ({ ...r, waitedMin: waited.get(r.id) ?? null, ...(r.title === CHAT_READ_TITLE && r.state === 'closed' ? { outcome: 'none' as const } : {}) })) }
    },
    spend: (admin) => sharedLogSpend('ai-sale', admin),
  },
}

export async function loadWorkers(client: SupabaseClient, admin: SupabaseClient, can: (permission: string) => boolean, board: AiSwitchBoard): Promise<WorkerInput[]> {
  return Promise.all(
    AI_WORKERS.map(async (worker): Promise<WorkerInput> => {
      const source = SOURCES[worker.key]
      const [report, spend] = await Promise.all([worker.permissions.some(can) ? source.report(client) : null, source.spend(admin).catch(() => ({ spentUsd: 0, capUsd: workerCapUsd(worker) }))])
      return { worker, report, spend, off: allStopped(board) || switchOf(board, worker.key)?.on === false }
    }),
  )
}

/**
 * Last run of the scheduled jobs that are not an AI, by schedule key. Only a
 * time is read, never a product or customer row. A key left out has no record.
 */
export async function loadJobRuns(admin: SupabaseClient): Promise<Record<string, string | null>> {
  const [tags, combo] = await Promise.all([
    lastProductTagRun(admin, cmsWebsiteId()).catch(() => null),
    admin.from('combos').select('sheet_checked_at').eq('website_id', cmsWebsiteId()).eq('sheet_sync', true).not('sheet_checked_at', 'is', null).order('sheet_checked_at', { ascending: false }).limit(1),
  ])
  return { 'tinh-nhan-san-pham': tags, 'doc-gia-combo': (combo.data?.[0] as { sheet_checked_at?: string } | undefined)?.sheet_checked_at ?? null }
}
