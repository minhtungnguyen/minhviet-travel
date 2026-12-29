import 'server-only'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { newRequestId } from '@/shared/http/request-id'
import { buildSearchText, estimateReadingMinutes, slugify } from '@/modules/content/domain/article-content'
import { articlePath } from '@/constants/content'
import { SITE_URL } from '@/constants/seo'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { AiImportError, classifyClaudeError } from '@/lib/ai-import/claude'
import { vietnamMonthStart, vietnamToday } from '@/lib/ai-import/job-model'
import { AI_ASSISTANT_CMS_KEY, type AiAssistantContent } from '@/lib/ai-marketing/assistant-content'
import { aiMarketingBudgetUsd, runSpend, writeNewsDraft, type RunSpend } from '@/lib/ai-marketing/claude'
import { newsMaxAgeOf, isProductArea, isSourceTier, isTopicChannel, normalizeDomain, type ProductArea, type SourceTier, type TopicChannel } from '@/lib/ai-marketing/config'
import { buildArticleBody, categoryFor, ctaPath, hasBlockingCheck, planTopics, runDraftChecks, sourceTierOf, vietnamWeekStart, type AiNewsDraft, type DraftCheck } from '@/lib/ai-marketing/draft'
import { buildHashtags, defaultCampaign, buildShareUrl, CHANNEL_SPECS, type ShareChannel } from '@/lib/share-kit/share-kit'
import { SHARE_KIT_CMS_KEY, type ShareKitContent } from '@/lib/share-kit/share-kit-content'
import { BRAND_COVER_CMS_KEY, type BrandCoverContent } from '@/lib/brand-cover/cover-content'
import { aiStoppedReason } from '@/lib/ai-hub/switches'
import { notifyAiFailures, type AiFailure } from '@/lib/ai-hub/ops-alert'
import { sendDraft } from '@/lib/ai-marketing/telegram/approval'
import { chooseCoverPhoto, coverPath, coverPhotoOfPath, placeLabels, type CoverChoice } from '@/lib/brand-cover/cover'

/**
 * Trợ lý truyền thông PR3: runs one AI news job end to end with the
 * service-role client (the jobs guard lets the worker write; staff only
 * queue, retry or archive). Output = a Tin tức DRAFT + Share Kit drafts +
 * citations. Nothing is ever published here.
 */

type Db = SupabaseClient
const admin = () => getAdminSupabaseClient() as unknown as Db

export type AiTopicRow = { id: string; title: string; brief: string; productArea: ProductArea; linkPath: string | null; postsPerWeek: number; newsMaxAgeDays: number; channels: TopicChannel[]; isActive: boolean; sortOrder: number }

function toTopic(r: Record<string, unknown>): AiTopicRow | null {
  if (!isProductArea(r.product_area)) return null
  return {
    id: String(r.id),
    title: String(r.title),
    brief: typeof r.brief === 'string' ? r.brief : '',
    productArea: r.product_area,
    linkPath: typeof r.link_path === 'string' && r.link_path ? r.link_path : null,
    postsPerWeek: Number(r.posts_per_week) || 0,
    newsMaxAgeDays: newsMaxAgeOf(r.news_max_age_days),
    channels: Array.isArray(r.channels) ? r.channels.filter(isTopicChannel) : ['web'],
    isActive: r.is_active === true,
    sortOrder: Number(r.sort_order) || 0,
  }
}

// ---------------------------------------------------------------------------
// Budget

export type AiMarketingBudget = { spentUsd: number; capUsd: number; exhausted: boolean }

export async function aiMarketingBudget(db: Db, websiteId: string, now = new Date()): Promise<AiMarketingBudget> {
  const { data, error } = await db.from('ai_marketing_jobs').select('cost_usd').eq('website_id', websiteId).gte('created_at', vietnamMonthStart(now)).limit(5000)
  if (error) throw new Error(error.message)
  const spentUsd = Number(((data ?? []) as { cost_usd: number | string }[]).reduce((sum, r) => sum + (Number(r.cost_usd) || 0), 0).toFixed(4))
  const capUsd = aiMarketingBudgetUsd()
  return { spentUsd, capUsd, exhausted: spentUsd >= capUsd }
}

// ---------------------------------------------------------------------------
// One job

async function loadSources(db: Db, websiteId: string) {
  const { data, error } = await db.from('ai_marketing_sources').select('id, domain, name, tier').eq('website_id', websiteId).eq('is_active', true)
  if (error) throw new Error(error.message)
  return ((data ?? []) as { id: string; domain: string; name: string; tier: string }[]).flatMap((r) => (isSourceTier(r.tier) ? [{ id: r.id, domain: r.domain, name: r.name, tier: r.tier as SourceTier }] : []))
}

async function recentSourceUrls(db: Db, websiteId: string, excludeJobId: string): Promise<string[]> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const { data } = await db.from('ai_marketing_citations').select('url, job_id').eq('website_id', websiteId).gte('created_at', since).limit(300)
  return ((data ?? []) as { url: string; job_id: string }[]).filter((r) => r.job_id !== excludeJobId).map((r) => r.url)
}

async function freeSlug(db: Db, websiteId: string, base: string): Promise<string> {
  const root = base || 'tin-du-lich'
  for (let i = 1; i <= 20; i++) {
    const slug = i === 1 ? root : `${root}-${i}`
    const { data } = await db.from('content_articles').select('id').eq('website_id', websiteId).eq('locale', 'vi').eq('slug', slug).limit(1)
    if (!data || data.length === 0) return slug
  }
  return `${root}-${Date.now().toString(36)}`
}

/** How often each Kho ảnh bìa photo is already used as a cover (least used goes first). */
async function coverUsage(db: Db, websiteId: string): Promise<Record<string, number>> {
  const { data } = await db.from('content_articles').select('cover_image_path').eq('website_id', websiteId).like('cover_image_path', '/anh-bia/%').is('deleted_at', null).limit(5000)
  const usage: Record<string, number> = {}
  for (const r of (data ?? []) as { cover_image_path: string | null }[]) {
    const key = coverPhotoOfPath(r.cover_image_path)
    if (key) usage[key] = (usage[key] ?? 0) + 1
  }
  return usage
}

const COVER_NOTE: Record<CoverChoice['reason'], string> = {
  place: 'Ảnh bìa: ảnh kho đúng địa danh',
  general: 'Ảnh bìa: ảnh kho nhóm "Chung"',
  no_place_photo: 'Ảnh bìa: mẫu Bản tin (kho chưa có ảnh của địa danh này)',
  no_place: 'Ảnh bìa: mẫu Bản tin',
}

function socialCaption(channel: ShareChannel, text: string, shareUrl: string, hotline: string, hashtags: string[]): string {
  const spec = CHANNEL_SPECS[channel]
  const link = spec.clickableLinks ? `Xem chi tiết: ${shareUrl}` : `Xem chi tiết: ${spec.linkHint ?? 'link ở phần giới thiệu'}`
  const tags = hashtags.slice(0, spec.recommendedHashtags).join(' ')
  return [text.trim(), `${link}\nHotline/Zalo: ${hotline}`, tags].filter(Boolean).join('\n\n').slice(0, spec.maxCaption)
}

const spendColumns = (r: RunSpend) => ({
  model: r.model.slice(0, 80),
  input_tokens: r.usage.inputTokens,
  output_tokens: r.usage.outputTokens,
  cache_read_tokens: r.usage.cacheReadTokens,
  cache_write_tokens: r.usage.cacheWriteTokens,
  search_count: r.searchCount,
  cost_usd: r.costUsd,
})

async function fail(db: Db, jobId: string, error: unknown): Promise<string> {
  // A failed run still costs money: record it, so the monthly cap stays true.
  const spent = runSpend(error)
  const e = error instanceof AiImportError ? error : classifyClaudeError(error)
  await db.from('ai_marketing_jobs').update({ ...(spent ? spendColumns(spent) : {}), status: 'failed', error: e.message.slice(0, 2000), finished_at: new Date().toISOString() }).eq('id', jobId)
  console.error('[tro-ly-truyen-thong] job failed', { jobId, code: e.code })
  return e.message
}

/**
 * queued → processing → ready (draft made) | done (no news) | failed.
 * Safe to call twice: only a queued job is picked up.
 * Returns the failure (topic + reason) so the morning run can report it,
 * 'no_news' so it can move on to another topic, else null.
 */
export async function processAiMarketingJob(jobId: string): Promise<AiFailure | 'no_news' | null> {
  const db = admin()
  const { data: claimed, error: claimError } = await db
    .from('ai_marketing_jobs')
    .update({ status: 'processing', started_at: new Date().toISOString(), error: null })
    .eq('id', jobId)
    .eq('status', 'queued')
    .select('id, website_id, topic_id, channels, attempts, created_by')
    .maybeSingle()
  if (claimError || !claimed) return null
  const job = claimed as { id: string; website_id: string; topic_id: string | null; channels: string[]; attempts: number; created_by: string | null }
  await db.from('ai_marketing_jobs').update({ attempts: (job.attempts ?? 0) + 1 }).eq('id', jobId)
  let topicTitle = ''
  try {
    const websiteId = job.website_id
    const budget = await aiMarketingBudget(db, websiteId)
    if (budget.exhausted) throw new AiImportError('config', 'budget_exhausted', `Đã dùng ${budget.spentUsd.toFixed(2)}/${budget.capUsd} USD tháng này cho Trợ lý truyền thông. Tháng sau sẽ chạy lại.`)
    if (!job.topic_id) throw new AiImportError('system', 'request_invalid', 'Lượt chạy này không gắn chủ đề.')
    const { data: topicRow } = await db.from('ai_marketing_topics').select('*').eq('id', job.topic_id).maybeSingle()
    const topic = topicRow ? toTopic(topicRow as Record<string, unknown>) : null
    if (!topic) throw new AiImportError('system', 'request_invalid', 'Chủ đề đã bị xóa.')
    topicTitle = topic.title
    const [sources, recentUrls, assistant, shareContent, site] = await Promise.all([
      loadSources(db, websiteId),
      recentSourceUrls(db, websiteId, jobId),
      getCmsPageContent(AI_ASSISTANT_CMS_KEY) as unknown as Promise<AiAssistantContent>,
      getCmsPageContent(SHARE_KIT_CMS_KEY) as unknown as Promise<ShareKitContent>,
      getSiteInfo(),
    ])
    const brandCover = (await getCmsPageContent(BRAND_COVER_CMS_KEY)) as unknown as BrandCoverContent
    const today = vietnamToday()
    const result = await writeNewsDraft({
      today,
      topic,
      sources,
      domains: sources.map((s) => s.domain),
      recentUrls,
      newsMaxAgeDays: topic.newsMaxAgeDays,
      styleNote: assistant.writing.styleNote,
      coverPlaces: brandCover.settings.useForAiDrafts ? placeLabels(brandCover.photos) : [],
    })
    const usageCols = spendColumns(result)
    const draft: AiNewsDraft = result.draft
    if (draft.status === 'no_news') {
      await db
        .from('ai_marketing_jobs')
        .update({ ...usageCols, status: 'done', result: { noNews: true, reason: draft.reason ?? '' }, checks: [], finished_at: new Date().toISOString() })
        .eq('id', jobId)
      return 'no_news'
    }
    const checks: DraftCheck[] = runDraftChecks(draft, { sources, seenUrls: result.seenUrls, bannedPhrases: assistant.writing.bannedPhrases, recentUrls, today, newsMaxAgeDays: topic.newsMaxAgeDays })

    // Tin tức DRAFT ---------------------------------------------------------
    const { category: wantedSlug, serviceTopic } = categoryFor(topic.productArea, draft.scope, draft.haiPhongSection)
    // The Hải Phòng categories may be renamed or not created yet: the draft then goes to the general one.
    const { category: generalSlug } = categoryFor(topic.productArea, draft.scope)
    const [{ data: cats }, { data: author }] = await Promise.all([
      db.from('content_categories').select('id, slug').eq('website_id', websiteId).eq('locale', 'vi').in('slug', [wantedSlug, generalSlug]).is('deleted_at', null),
      db.from('content_authors').select('id').eq('slug', 'ban-bien-tap').maybeSingle(),
    ])
    const found = (cats ?? []) as { id: string; slug: string }[]
    const category = found.find((c) => c.slug === wantedSlug) ?? found.find((c) => c.slug === generalSlug)
    if (!category) throw new AiImportError('system', 'request_invalid', `Không tìm thấy chuyên mục Tin tức "${wantedSlug}".`)
    const { id: categoryId, slug: categorySlug } = category
    const body = buildArticleBody(draft, {
      linkPath: ctaPath(topic.linkPath, draft.scope),
      today,
      disclaimer: assistant.writing.disclaimer,
      cta: { title: assistant.writing.ctaTitle, description: assistant.writing.ctaDescription, label: assistant.writing.ctaLabel },
      domainOf: (url) => normalizeDomain(url) ?? url,
    })
    const slug = await freeSlug(db, websiteId, slugify(draft.title))
    // Brand cover (owner 22/12/2026): a Kho ảnh bìa photo only when its place matches exactly, else "Bản tin".
    const articleId = randomUUID()
    const coverChoice = brandCover.settings.useForAiDrafts ? chooseCoverPhoto(brandCover.photos, draft.place ?? null, await coverUsage(db, websiteId)) : null
    const cover = coverChoice ? { coverImagePath: coverPath(articleId, coverChoice.photo), featuredMediaId: null as string | null } : null
    if (!cover) checks.push({ level: 'warn', code: 'no_cover', message: 'Chưa có ảnh bìa: chọn ảnh trong Thư viện ảnh trước khi đăng.' })
    const coverInfo = coverChoice ? { note: COVER_NOTE[coverChoice.reason], place: draft.place ?? null, photoPlace: coverChoice.photo?.place ?? null, path: cover?.coverImagePath ?? null } : null
    const { data: article, error: articleError } = await db
      .from('content_articles')
      .insert({
        id: articleId,
        website_id: websiteId,
        locale: 'vi',
        slug,
        primary_category_id: categoryId,
        author_id: (author as { id: string } | null)?.id ?? null,
        status: 'DRAFT',
        title: draft.title,
        excerpt: draft.excerpt || null,
        body,
        search_text: buildSearchText(draft.title, draft.excerpt, body),
        cover_image_path: cover?.coverImagePath ?? null,
        featured_media_id: cover?.featuredMediaId ?? null,
        schema_type: 'NewsArticle',
        reading_minutes: estimateReadingMinutes(body),
        created_by: job.created_by,
        updated_by: job.created_by,
      })
      .select('id')
      .single()
    if (articleError || !article) throw new AiImportError('system', 'unknown', `Không lưu được bài nháp: ${articleError?.message ?? ''}`.slice(0, 500))
    await db.from('content_article_revisions').insert({ article_id: articleId, revision_number: 1, snapshot: {
        title: draft.title,
        slug,
        excerpt: draft.excerpt || null,
        body,
        primaryCategoryId: categoryId,
        authorId: (author as { id: string } | null)?.id ?? null,
        reviewerId: null,
        featuredMediaId: cover?.featuredMediaId ?? null,
        coverImagePath: cover?.coverImagePath ?? null,
        schemaType: 'NewsArticle',
        isFeatured: false,
        status: 'DRAFT',
      }, created_by: job.created_by })
    if (serviceTopic) {
      const { data: st } = await db.from('content_service_topics').select('id').eq('website_id', websiteId).eq('key', serviceTopic).eq('status', 'ACTIVE').maybeSingle()
      if (st) await db.from('content_article_service_topics').upsert({ article_id: articleId, topic_id: (st as { id: string }).id, created_by: job.created_by }, { onConflict: 'article_id,topic_id', ignoreDuplicates: true })
    }

    // Citations -------------------------------------------------------------
    const sourceIdByDomain = new Map(sources.map((s) => [s.domain, s.id]))
    const citations = draft.sources.flatMap((src) => {
      const domain = normalizeDomain(src.url)
      if (!domain || !/^https:\/\//.test(src.url)) return []
      const match = sources.filter((s) => domain === s.domain || domain.endsWith(`.${s.domain}`)).sort((a, b) => b.domain.length - a.domain.length)[0]
      return [
        {
          website_id: websiteId,
          job_id: jobId,
          source_id: match ? (sourceIdByDomain.get(match.domain) ?? null) : null,
          url: src.url.slice(0, 1000),
          domain,
          title: src.title.slice(0, 400),
          published_on: src.publishedOn,
          excerpt: src.usedFor ? src.usedFor.slice(0, 800) : null,
          tier: sourceTierOf(src.url, sources) ?? 'news',
        },
      ]
    })
    if (citations.length) await db.from('ai_marketing_citations').insert(citations)

    // Share Kit drafts (posted by hand after the article is published) -------
    const path = articlePath(slug)
    const campaign = defaultCampaign({ type: 'article', ref: slug })
    const hashtags = buildHashtags(shareContent.hashtags.brand, shareContent.hashtags.article, draft.hashtags)
    const imageUrl = cover?.coverImagePath ?? null
    const channels = topic.channels.filter((c): c is ShareChannel => c !== 'web')
    const posts = channels
      .filter((c) => draft.social[c]?.trim())
      .map((channel) => {
        const shareUrl = buildShareUrl(SITE_URL, path, channel, campaign)
        return {
          website_id: websiteId,
          content_type: 'article',
          content_ref: slug,
          content_title: draft.title.slice(0, 300),
          content_path: path,
          channel,
          caption: socialCaption(channel, draft.social[channel], shareUrl, site.hotline.display, hashtags),
          hashtags: hashtags.slice(0, CHANNEL_SPECS[channel].recommendedHashtags),
          utm_campaign: campaign,
          share_url: shareUrl,
          image_url: imageUrl,
          status: 'draft',
          ai_job_id: jobId,
        }
      })
    if (posts.length) {
      const { error: postError } = await db.from('share_kit_posts').insert(posts)
      if (postError) checks.push({ level: 'warn', code: 'share_failed', message: `Không tạo được bài mạng xã hội: ${postError.message}`.slice(0, 300) })
    }

    await db
      .from('ai_marketing_jobs')
      .update({
        ...usageCols,
        status: 'ready',
        article_id: articleId,
        utm_campaign: campaign,
        result: { articleId, slug, title: draft.title, categorySlug, socialCount: posts.length, sourceCount: citations.length, blocked: hasBlockingCheck(checks), cover: coverInfo },
        checks,
        finished_at: new Date().toISOString(),
      })
      .eq('id', jobId)
    await recordAuditLog({
      actorUserId: job.created_by,
      organizationId: null,
      websiteId,
      action: 'ai_marketing.job.ready',
      entityType: 'content_article',
      entityId: articleId,
      requestId: newRequestId(),
      source: 'system',
      reason: draft.title.slice(0, 200),
    }).catch(() => undefined)
    // The draft is saved: a Telegram problem must not mark the run as failed.
    await sendDraft(jobId).catch((error) => console.error('[telegram-duyet-bai] send failed', { jobId, error: error instanceof Error ? error.message : 'unknown' }))
    return null
  } catch (error) {
    return { what: topicTitle || '(không rõ chủ đề)', reason: await fail(db, jobId, error) }
  }
}

/** A job stuck in "processing" (server restarted mid-run) is marked failed after 20 minutes. */
export async function failStaleAiMarketingJobs(db: Db = admin()) {
  const before = new Date(Date.now() - 20 * 60_000).toISOString()
  await db.from('ai_marketing_jobs').update({ status: 'failed', error: 'Lượt chạy bị gián đoạn (máy chủ khởi động lại). Bấm "Chạy lại".', finished_at: new Date().toISOString() }).eq('status', 'processing').lt('started_at', before)
}

// ---------------------------------------------------------------------------
// Daily run (06:00, .github/workflows/tro-ly-truyen-thong.yml)

export type DailyPlan = { skipped: string | null; jobIds: string[] }

/** Safe to call again the same morning: it only tops up to draftsPerDay. `replacing`: see planTopics. */
export async function planDailyRun(websiteId: string, { now = new Date(), replacing }: { now?: Date; replacing?: number } = {}): Promise<DailyPlan> {
  const db = admin()
  await failStaleAiMarketingJobs(db)
  const assistant = (await getCmsPageContent(AI_ASSISTANT_CMS_KEY)) as unknown as AiAssistantContent
  if (!assistant.run.autoRun) return { skipped: 'Chạy tự động đang TẮT (Admin → Nội dung trang → Trợ lý truyền thông AI).', jobIds: [] }
  const stopped = await aiStoppedReason('ai-marketing')
  if (stopped) return { skipped: stopped, jobIds: [] }
  const budget = await aiMarketingBudget(db, websiteId, now)
  if (budget.exhausted) return { skipped: `Hết ngân sách tháng (${budget.spentUsd.toFixed(2)}/${budget.capUsd} USD).`, jobIds: [] }
  const [{ data: topicRows, error }, { data: weekJobs }] = await Promise.all([
    db.from('ai_marketing_topics').select('*').eq('website_id', websiteId),
    db.from('ai_marketing_jobs').select('topic_id, created_by, created_at, status, article_id').eq('website_id', websiteId).gte('created_at', vietnamWeekStart(now)).limit(1000),
  ])
  if (error) throw new Error(error.message)
  const topics = ((topicRows ?? []) as Record<string, unknown>[]).map(toTopic).filter((t): t is AiTopicRow => t !== null)
  const runs = ((weekJobs ?? []) as { topic_id: string | null; created_by: string | null; created_at: string; status: string; article_id: string | null }[]).map((j) => ({
    topicId: j.topic_id,
    automatic: j.created_by === null,
    day: vietnamToday(new Date(j.created_at)),
    status: j.status,
    hasArticle: j.article_id !== null,
  }))
  const { topics: picked, skipped } = planTopics({ topics, runs, today: vietnamToday(now), draftsPerDay: assistant.run.draftsPerDay, replacing })
  if (skipped) return { skipped, jobIds: [] }
  const { data: inserted, error: insertError } = await db
    .from('ai_marketing_jobs')
    .insert(picked.map((t) => ({ website_id: websiteId, kind: 'news', topic_id: t.id, channels: t.channels.length ? t.channels : ['web'], status: 'queued', created_by: null })))
    .select('id')
  if (insertError) throw new Error(insertError.message)
  return { skipped: null, jobIds: ((inserted ?? []) as { id: string }[]).map((r) => r.id) }
}

/**
 * One after another: keeps the Claude rate and the VPS load low. Nobody is
 * watching the morning run, so its failures ring Nhóm Vận hành, one message
 * for the whole run ("Soạn ngay" shows its error on screen instead).
 * A topic without news is replaced by the next topic of the week; the switch
 * and the monthly budget are checked again before each replacement.
 */
export async function runDailyJobs(websiteId: string, firstIds: string[]) {
  const failures: AiFailure[] = []
  let total = 0
  let jobIds = firstIds
  while (jobIds.length) {
    total += jobIds.length
    let noNews = 0
    for (const id of jobIds) {
      const outcome = await processAiMarketingJob(id)
      if (outcome === 'no_news') noNews++
      else if (outcome) failures.push(outcome)
    }
    // Every replacement is a topic not tried today, and planTopics caps the searches: this ends.
    jobIds = noNews ? await planReplacements(websiteId, noNews) : []
  }
  await notifyAiFailures('ai-marketing', failures, total)
}

/** The drafts already written stay, whatever happens here. */
async function planReplacements(websiteId: string, replacing: number): Promise<string[]> {
  try {
    return (await planDailyRun(websiteId, { replacing })).jobIds
  } catch (error) {
    console.error('[tro-ly-truyen-thong] could not plan replacements', error instanceof Error ? error.message : error)
    return []
  }
}
