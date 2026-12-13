import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import type { ServiceTopic } from '@/modules/content/domain/service-topics'

/**
 * Tables of database/migrations/0047_content_service_topics.sql
 * (content_service_topics, content_article_service_topics, content_articles.expires_at).
 *
 * Until 0047 is applied the reads return `null` ("not available") instead
 * of throwing, so Admin and the public pages keep working on an older
 * database: Admin hides the two fields, service pages hide the block.
 */
const MISSING_SCHEMA = new Set(['42P01', '42703', 'PGRST200', 'PGRST204', 'PGRST205'])
export const isMissingServiceTopicSchema = (error: Pick<PostgrestError, 'code'> | null | undefined) => Boolean(error && MISSING_SCHEMA.has(error.code))

type TopicRow = { id: string; key: string; name: string; description: string | null; status: ServiceTopic['status']; position: number }
const mapTopic = (r: TopicRow): ServiceTopic => ({ id: r.id, key: r.key, name: r.name, description: r.description, status: r.status, position: r.position })

export type ArticleServing = { topicIds: string[]; expiresAt: string | null }

export class ServiceTopicRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = client as unknown as SupabaseClient
  }

  /** Every topic the caller may see (RLS: visitors get ACTIVE only), ordered. `null` = migration 0047 not applied. */
  async listTopics(websiteId: string): Promise<ServiceTopic[] | null> {
    const { data, error } = await this.db
      .from('content_service_topics')
      .select('id, key, name, description, status, position')
      .eq('website_id', websiteId)
      .order('position')
      .order('name')
    if (isMissingServiceTopicSchema(error)) return null
    if (error) throw mapDatabaseError(error, 'ContentServiceTopic')
    return (data as TopicRow[]).map(mapTopic)
  }

  async findActiveTopicByKey(websiteId: string, key: string): Promise<ServiceTopic | null> {
    const { data, error } = await this.db
      .from('content_service_topics')
      .select('id, key, name, description, status, position')
      .eq('website_id', websiteId)
      .eq('key', key)
      .eq('status', 'ACTIVE')
      .maybeSingle()
    if (isMissingServiceTopicSchema(error)) return null
    if (error) throw mapDatabaseError(error, 'ContentServiceTopic')
    return data ? mapTopic(data as TopicRow) : null
  }

  /** Article ids linked to a topic (RLS: visitors only get published articles). */
  async listArticleIdsForTopic(topicId: string): Promise<string[]> {
    const { data, error } = await this.db.from('content_article_service_topics').select('article_id').eq('topic_id', topicId).limit(1000)
    if (isMissingServiceTopicSchema(error)) return []
    if (error) throw mapDatabaseError(error, 'ContentArticleServiceTopic')
    return (data as { article_id: string }[]).map((r) => r.article_id)
  }

  /** Topic ids per article, for the Admin list (one query for the whole page). */
  async listTopicIdsByArticle(articleIds: string[]): Promise<Map<string, string[]> | null> {
    const map = new Map<string, string[]>()
    if (articleIds.length === 0) return map
    const { data, error } = await this.db.from('content_article_service_topics').select('article_id, topic_id').in('article_id', articleIds.slice(0, 500))
    if (isMissingServiceTopicSchema(error)) return null
    if (error) throw mapDatabaseError(error, 'ContentArticleServiceTopic')
    for (const r of data as { article_id: string; topic_id: string }[]) map.set(r.article_id, [...(map.get(r.article_id) ?? []), r.topic_id])
    return map
  }

  /** Linked topics + "Hiển thị đến" of one article. `null` = migration 0047 not applied. */
  async getArticleServing(articleId: string): Promise<ArticleServing | null> {
    const [links, article] = await Promise.all([
      this.db.from('content_article_service_topics').select('topic_id').eq('article_id', articleId),
      this.db.from('content_articles').select('expires_at').eq('id', articleId).maybeSingle(),
    ])
    if (isMissingServiceTopicSchema(links.error) || isMissingServiceTopicSchema(article.error)) return null
    if (links.error) throw mapDatabaseError(links.error, 'ContentArticleServiceTopic')
    if (article.error) throw mapDatabaseError(article.error, 'ContentArticle')
    return {
      topicIds: (links.data as { topic_id: string }[]).map((r) => r.topic_id),
      expiresAt: ((article.data as { expires_at: string | null } | null)?.expires_at as string | null) ?? null,
    }
  }

  async linkTopics(articleId: string, topicIds: string[], createdBy: string): Promise<void> {
    if (topicIds.length === 0) return
    const { error } = await this.db
      .from('content_article_service_topics')
      .upsert(topicIds.map((topicId) => ({ article_id: articleId, topic_id: topicId, created_by: createdBy })), { onConflict: 'article_id,topic_id', ignoreDuplicates: true })
    if (error) throw mapDatabaseError(error, 'ContentArticleServiceTopic')
  }

  async unlinkTopics(articleId: string, topicIds: string[]): Promise<void> {
    if (topicIds.length === 0) return
    const { error } = await this.db.from('content_article_service_topics').delete().eq('article_id', articleId).in('topic_id', topicIds)
    if (error) throw mapDatabaseError(error, 'ContentArticleServiceTopic')
  }

  async setExpiresAt(articleId: string, expiresAt: string | null): Promise<void> {
    const { error } = await this.db.from('content_articles').update({ expires_at: expiresAt }).eq('id', articleId)
    if (error) throw mapDatabaseError(error, 'ContentArticle')
  }
}
