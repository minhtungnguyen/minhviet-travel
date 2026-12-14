import { PRODUCT_TYPES, productTagKey, type ProductType } from './product-ref'

/**
 * Nhãn sản phẩm có số liệu thật (owner 14/12/2026):
 *   most_booked   "Được đặt nhiều"      đơn chốt (CRM "đã chốt") gắn sản phẩm, mỗi SĐT 1 lần
 *   most_interest "Được quan tâm nhiều"  khách khác nhau bấm liên hệ / gửi form / bấm Đặt vé
 *   most_viewed   "Xem nhiều"            lượt xem, mỗi khách mỗi ngày 1 lần
 * Per product group, only products at or above the threshold, top N,
 * one tag per product (booked > interest > viewed). Pure: no I/O.
 */
export const TAG_KINDS = ['most_booked', 'most_interest', 'most_viewed'] as const
export type TagKind = (typeof TAG_KINDS)[number]

export type TagConfig = {
  enabled: boolean
  topN: number
  booked: { min: number; days: number }
  interest: { min: number; days: number }
  views: { min: number; days: number }
  labels: Record<TagKind, string>
}

export const DEFAULT_TAG_CONFIG: TagConfig = {
  enabled: true,
  topN: 3,
  booked: { min: 3, days: 90 },
  interest: { min: 5, days: 30 },
  views: { min: 30, days: 30 },
  labels: { most_booked: 'Được đặt nhiều', most_interest: 'Được quan tâm nhiều', most_viewed: 'Xem nhiều' },
}

const int = (v: unknown, fallback: number, lo: number, hi: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : Number.NaN
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback
}
const text = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : fallback)

/** Rows of product_tags.* settings ({ key, value }); bad or empty values fall back to the defaults. */
export function tagConfigFromSettings(rows: { key: string; value: unknown }[]): TagConfig {
  const v = new Map(rows.map((r) => [r.key, r.value]))
  const d = DEFAULT_TAG_CONFIG
  const enabledRaw = v.get('product_tags.enabled')
  return {
    enabled: enabledRaw === undefined || enabledRaw === null ? d.enabled : enabledRaw === true || enabledRaw === 'true',
    topN: int(v.get('product_tags.top_n'), d.topN, 1, 20),
    booked: { min: int(v.get('product_tags.booked_min'), d.booked.min, 1, 100000), days: int(v.get('product_tags.booked_days'), d.booked.days, 1, 730) },
    interest: { min: int(v.get('product_tags.interest_min'), d.interest.min, 1, 100000), days: int(v.get('product_tags.interest_days'), d.interest.days, 1, 365) },
    views: { min: int(v.get('product_tags.views_min'), d.views.min, 1, 10000000), days: int(v.get('product_tags.views_days'), d.views.days, 1, 365) },
    labels: {
      most_booked: text(v.get('product_tags.label_most_booked'), d.labels.most_booked),
      most_interest: text(v.get('product_tags.label_most_interest'), d.labels.most_interest),
      most_viewed: text(v.get('product_tags.label_most_viewed'), d.labels.most_viewed),
    },
  }
}

export type ProductMetrics = { type: ProductType; key: string; views: number; interest: number; booked: number }
export type ComputedTag = { type: ProductType; key: string; tag: TagKind; label: string; rank: number; metric: number }

const METRIC: Record<TagKind, { field: 'booked' | 'interest' | 'views'; conf: 'booked' | 'interest' | 'views' }> = {
  most_booked: { field: 'booked', conf: 'booked' },
  most_interest: { field: 'interest', conf: 'interest' },
  most_viewed: { field: 'views', conf: 'views' },
}

export function computeTags(metrics: ProductMetrics[], config: TagConfig): ComputedTag[] {
  if (!config.enabled) return []
  const out: ComputedTag[] = []
  for (const type of PRODUCT_TYPES) {
    const group = metrics.filter((m) => m.type === type)
    const taken = new Set<string>()
    for (const tag of TAG_KINDS) {
      const { field, conf } = METRIC[tag]
      const ranked = group
        .filter((m) => m[field] >= config[conf].min)
        .sort((a, b) => b[field] - a[field] || a.key.localeCompare(b.key))
        .slice(0, config.topN)
      ranked.forEach((m, i) => {
        const id = productTagKey(m.type, m.key)
        if (taken.has(id)) return
        taken.add(id)
        out.push({ type, key: m.key, tag, label: config.labels[tag], rank: i + 1, metric: m[field] })
      })
    }
  }
  return out
}

/**
 * Merge raw counts into one metrics row per product.
 *   daily: product_engagement_daily rows (already "one visitor once per day")
 *   bookedLeads: won leads with a product and a phone; one phone counts once per product.
 */
export function buildMetrics(
  daily: { product_type: string; product_key: string; kind: string; day: string; visitors: number }[],
  bookedLeads: { product_type: string; product_key: string; phone: string }[],
  windows: { viewsSince: string; interestSince: string },
): ProductMetrics[] {
  const map = new Map<string, ProductMetrics>()
  const row = (type: string, key: string) => {
    const id = productTagKey(type, key)
    let m = map.get(id)
    if (!m) {
      m = { type: type as ProductType, key, views: 0, interest: 0, booked: 0 }
      map.set(id, m)
    }
    return m
  }
  const known = new Set<string>(PRODUCT_TYPES)
  for (const d of daily) {
    if (!known.has(d.product_type)) continue
    if (d.kind === 'view' && d.day >= windows.viewsSince) row(d.product_type, d.product_key).views += d.visitors
    if (d.kind === 'interest' && d.day >= windows.interestSince) row(d.product_type, d.product_key).interest += d.visitors
  }
  const phones = new Set<string>()
  for (const l of bookedLeads) {
    if (!known.has(l.product_type)) continue
    const phone = l.phone.replace(/\D/g, '').replace(/^84/, '0')
    const id = `${productTagKey(l.product_type, l.product_key)}|${phone}`
    if (!phone || phones.has(id)) continue
    phones.add(id)
    row(l.product_type, l.product_key).booked += 1
  }
  return [...map.values()]
}

/** "YYYY-MM-DD" of the Vietnam day `days` before now (inclusive window start). */
export function vnDaySince(days: number, now = new Date()): string {
  const vn = new Date(now.getTime() + 7 * 3600 * 1000)
  vn.setUTCDate(vn.getUTCDate() - (days - 1))
  return vn.toISOString().slice(0, 10)
}
