/**
 * "Chủ đề dịch vụ liên quan" of a Tin tức article (migration 0047).
 *
 * Two separate axes on one article:
 *   - Chuyên mục chính (content_articles.primary_category_id): exactly one,
 *     drives /tin-tuc listings and breadcrumbs. Unchanged.
 *   - Chủ đề dịch vụ (content_article_service_topics): zero or more, links
 *     the article to service pages (/ve-may-bay, /ve-vui-choi...).
 */

export type ServiceTopicStatus = 'ACTIVE' | 'INACTIVE'

export type ServiceTopic = {
  id: string
  key: string
  name: string
  description: string | null
  status: ServiceTopicStatus
  position: number
}

export type ServiceTopicPlan = {
  /** Topic ids to link. */
  add: string[]
  /** Topic ids to unlink. */
  remove: string[]
  /** Requested ids that cannot be linked (unknown, other website, or hidden and not already linked). */
  rejected: string[]
}

/**
 * Turns "the topics the editor ticked" into the minimal add/remove set.
 * Saving the same selection twice is a no-op (idempotent). A topic that
 * was hidden (INACTIVE) after being linked may stay linked, but cannot be
 * newly added.
 */
export function planServiceTopicChange(current: string[], requested: string[], topics: ServiceTopic[]): ServiceTopicPlan {
  const byId = new Map(topics.map((t) => [t.id, t]))
  const currentSet = new Set(current)
  const wanted = [...new Set(requested)]
  const rejected = wanted.filter((id) => {
    const topic = byId.get(id)
    if (!topic) return true
    return topic.status !== 'ACTIVE' && !currentSet.has(id)
  })
  const accepted = new Set(wanted.filter((id) => !rejected.includes(id)))
  return {
    add: [...accepted].filter((id) => !currentSet.has(id)),
    remove: current.filter((id) => !accepted.has(id)),
    rejected,
  }
}

/** True when the article should appear in a service-page block at `now`. */
export function isWithinDisplayWindow(expiresAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!expiresAt) return true
  const t = Date.parse(expiresAt)
  return Number.isNaN(t) || t > now.getTime()
}
