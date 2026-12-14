/**
 * Which public page serves which "Chủ đề dịch vụ" (migration 0047).
 *
 * The ONE place that ties a URL to a topic key: pages never hard-code a
 * slug or run their own query. Several pages may share a topic (all tour
 * pages use `tour`). When a URL changes, change it here; the test checks
 * every path still has a page.
 *
 * `blockKey` = the section of CMS key "bai-viet-theo-dich-vu" holding the
 * heading/intro/limit/on-off of that page's block; only pages that render
 * the block have one (/ve-may-bay, /ve-vui-choi).
 */

export const SERVICE_TOPIC_KEYS = [
  've-may-bay',
  've-vui-choi',
  'tour',
  'khach-san-resort',
  'du-thuyen',
  'thue-xe',
  'visa',
  'bao-hiem',
  'combo',
  'mice',
] as const

export type ServiceTopicKey = (typeof SERVICE_TOPIC_KEYS)[number]

export type ServiceTopicRoute = { path: string; topicKey: ServiceTopicKey; blockKey?: 'veMayBay' | 'veVuiChoi' }

export const SERVICE_TOPIC_ROUTES: ServiceTopicRoute[] = [
  { path: '/ve-may-bay', topicKey: 've-may-bay', blockKey: 'veMayBay' },
  { path: '/ve-vui-choi', topicKey: 've-vui-choi', blockKey: 'veVuiChoi' },
  { path: '/tour-ghep-quoc-te', topicKey: 'tour' },
  { path: '/tour-ghep-trong-nuoc', topicKey: 'tour' },
  { path: '/tour-thiet-ke', topicKey: 'tour' },
  { path: '/hotels', topicKey: 'khach-san-resort' },
  { path: '/cruises', topicKey: 'du-thuyen' },
  { path: '/car-rental', topicKey: 'thue-xe' },
  { path: '/visa', topicKey: 'visa' },
  { path: '/insurance', topicKey: 'bao-hiem' },
  { path: '/combo', topicKey: 'combo' },
  { path: '/mice', topicKey: 'mice' },
  { path: '/team-building', topicKey: 'mice' },
]

/** Pages that actually render a block, i.e. need a cache refresh when an article's topics, status or end date change. */
export const SERVICE_TOPIC_BLOCK_PATHS = SERVICE_TOPIC_ROUTES.filter((r) => r.blockKey).map((r) => r.path)

export function routeForPath(path: string): ServiceTopicRoute | undefined {
  return SERVICE_TOPIC_ROUTES.find((r) => r.path === path)
}
