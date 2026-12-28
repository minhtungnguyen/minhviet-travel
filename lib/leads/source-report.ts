import { ATTRIBUTION_CHANNELS, channelLabel, type AttributionChannel } from '@/lib/attribution/attribution'

/**
 * "Khách đến từ đâu" report (Admin → Nguồn khách). Pure functions over rows
 * already stored by the site: form_submissions (first/last channel, UTM,
 * page the form was sent from, landing page) and contact_click_events.
 * No name, email or phone is read for this report.
 *
 * Like a shop's tally sheet at the end of the month: how many customers came
 * from each street (channel), which flyer they held (campaign), which
 * window display brought them in (landing page) and which counter they
 * asked at (form page).
 */

export const REPORT_RANGES = ['7', '30', '90', 'thang-nay', 'thang-truoc'] as const
export type ReportRange = (typeof REPORT_RANGES)[number]
export const REPORT_RANGE_LABEL: Record<ReportRange, string> = {
  '7': '7 ngày',
  '30': '30 ngày',
  '90': '90 ngày',
  'thang-nay': 'Tháng này',
  'thang-truoc': 'Tháng trước',
}
export const parseReportRange = (v: unknown): ReportRange => ((REPORT_RANGES as readonly string[]).includes(String(v)) ? (v as ReportRange) : '30')

/** Vietnam has no DST: month boundaries are computed at UTC+7. */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000

export function rangeBounds(range: ReportRange, now: Date = new Date()): { from: Date; to: Date } {
  if (range === 'thang-nay' || range === 'thang-truoc') {
    const vn = new Date(now.getTime() + VN_OFFSET_MS)
    const y = vn.getUTCFullYear()
    const m = vn.getUTCMonth() - (range === 'thang-truoc' ? 1 : 0)
    const from = new Date(Date.UTC(y, m, 1) - VN_OFFSET_MS)
    const to = range === 'thang-truoc' ? new Date(Date.UTC(y, m + 1, 1) - VN_OFFSET_MS) : now
    return { from, to }
  }
  return { from: new Date(now.getTime() - Number(range) * 24 * 60 * 60 * 1000), to: now }
}

/** Report channel = website channel, or "manual" for leads staff typed in from personal chats. */
export type ReportChannel = AttributionChannel | 'manual'
export const REPORT_CHANNELS: readonly ReportChannel[] = [...ATTRIBUTION_CHANNELS, 'manual']
export const reportChannelLabel = (c: ReportChannel) => (c === 'manual' ? 'Nhập tay (chat cá nhân)' : channelLabel(c))

export type ReportLead = {
  submittedAt: string
  isSpam: boolean
  /** Merged into another lead: not counted twice. */
  isDuplicate: boolean
  won: boolean
  channel: ReportChannel
  firstChannel: ReportChannel
  utmSource: string
  utmMedium: string
  utmCampaign: string
  /** Path of the page the form was sent from. */
  formPath: string
  formTitle: string
  /** First page of the visit that brought the lead (last touch). */
  landingPath: string
}

export type ReportClick = { createdAt: string; channel: string; pagePath: string; lastChannel: string; utmSource?: string; utmMedium?: string; utmCampaign?: string }

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const asChannel = (v: unknown): AttributionChannel | null => ((ATTRIBUTION_CHANNELS as readonly string[]).includes(str(v)) ? (str(v) as AttributionChannel) : null)

/** URL or path → path without query (UTM tags would split one page into many rows). */
export function pathOf(urlOrPath: string): string {
  if (!urlOrPath) return ''
  try {
    return decodeURIComponent(new URL(urlOrPath, 'https://x.invalid').pathname) || '/'
  } catch {
    return urlOrPath.split('?')[0] || '/'
  }
}

export function rowToReportLead(row: Record<string, unknown>): ReportLead {
  const manual = Boolean(str(row.source_label)) || str(row.form_source) === 'manual-entry'
  const last = asChannel(row.last_channel) ?? 'direct'
  const first = asChannel(row.first_channel) ?? last
  const touch = row.last_touch && typeof row.last_touch === 'object' ? (row.last_touch as Record<string, unknown>) : {}
  return {
    submittedAt: str(row.submitted_at) || str(row.created_at),
    isSpam: row.status === 'SPAM',
    isDuplicate: Boolean(str(row.duplicate_of)),
    won: row.sales_stage === 'won',
    channel: manual ? 'manual' : last,
    firstChannel: manual ? 'manual' : first,
    utmSource: str(row.utm_source).toLowerCase(),
    utmMedium: str(row.utm_medium).toLowerCase(),
    utmCampaign: str(row.utm_campaign),
    formPath: pathOf(str(row.source_url)),
    formTitle: str(row.page_title),
    landingPath: pathOf(str(touch.landingPath)),
  }
}

export type CountRow = { key: string; label: string; leads: number; won: number }
/** Presses on Zalo / Gọi / Messenger / Chỉ đường count too: most customers never send the form. */
export type CampaignRow = CountRow & { clicks: number }
export type ChannelRow = { channel: ReportChannel; label: string; leads: number; won: number; firstTouchLeads: number; clicks: Record<'zalo' | 'phone' | 'messenger' | 'map', number> }
export type ClickPageRow = { path: string; zalo: number; phone: number; messenger: number; map: number; total: number }

export type SourceReport = {
  from: string
  to: string
  totals: { leads: number; won: number; spam: number; clicks: number; withCampaign: number }
  channels: ChannelRow[]
  campaigns: CampaignRow[]
  formPages: CountRow[]
  landingPages: CountRow[]
  clickPages: ClickPageRow[]
}

const inRange = (iso: string, from: Date, to: Date) => {
  const t = new Date(iso).getTime()
  return Number.isFinite(t) && t >= from.getTime() && t < to.getTime() + 1
}

function tally(leads: ReportLead[], keyOf: (l: ReportLead) => { key: string; label: string } | null, limit: number): CountRow[] {
  const map = new Map<string, CountRow>()
  for (const l of leads) {
    const k = keyOf(l)
    if (!k) continue
    const row = map.get(k.key) ?? { key: k.key, label: k.label, leads: 0, won: 0 }
    row.leads += 1
    if (l.won) row.won += 1
    map.set(k.key, row)
  }
  return [...map.values()].sort((a, b) => b.leads - a.leads || b.won - a.won || a.label.localeCompare(b.label, 'vi')).slice(0, limit)
}

/** Only visits that carry a campaign name; utm_source alone is often just the referrer (google.com). */
function tallyCampaigns(leads: ReportLead[], clicks: ReportClick[], limit: number): CampaignRow[] {
  const map = new Map<string, CampaignRow>()
  const rowOf = (campaign = '', source = '', medium = '') => {
    if (!campaign) return null
    const from = [source.toLowerCase(), medium.toLowerCase()].filter(Boolean).join(' / ')
    const key = `${campaign.toLowerCase()}|${source.toLowerCase()}|${medium.toLowerCase()}`
    const row = map.get(key) ?? { key, label: [campaign, from].filter(Boolean).join(' · '), leads: 0, won: 0, clicks: 0 }
    map.set(key, row)
    return row
  }
  for (const l of leads) {
    const row = rowOf(l.utmCampaign, l.utmSource, l.utmMedium)
    if (!row) continue
    row.leads += 1
    if (l.won) row.won += 1
  }
  for (const c of clicks) {
    const row = rowOf(c.utmCampaign, c.utmSource, c.utmMedium)
    if (row) row.clicks += 1
  }
  return [...map.values()].sort((a, b) => b.leads - a.leads || b.clicks - a.clicks || a.label.localeCompare(b.label, 'vi')).slice(0, limit)
}

const CLICK_KINDS = ['zalo', 'phone', 'messenger', 'map'] as const

export function buildSourceReport(allLeads: ReportLead[], allClicks: ReportClick[], range: ReportRange, now: Date = new Date()): SourceReport {
  const { from, to } = rangeBounds(range, now)
  const period = allLeads.filter((l) => inRange(l.submittedAt, from, to) && !l.isDuplicate)
  const leads = period.filter((l) => !l.isSpam)
  const clicks = allClicks.filter((c) => inRange(c.createdAt, from, to) && (CLICK_KINDS as readonly string[]).includes(c.channel))

  const channels: ChannelRow[] = REPORT_CHANNELS.map((channel) => ({
    channel,
    label: reportChannelLabel(channel),
    leads: leads.filter((l) => l.channel === channel).length,
    won: leads.filter((l) => l.channel === channel && l.won).length,
    firstTouchLeads: leads.filter((l) => l.firstChannel === channel).length,
    clicks: Object.fromEntries(CLICK_KINDS.map((k) => [k, clicks.filter((c) => c.channel === k && (asChannel(c.lastChannel) ?? 'direct') === channel).length])) as ChannelRow['clicks'],
  }))
    .filter((r) => r.leads + r.firstTouchLeads + Object.values(r.clicks).reduce((a, b) => a + b, 0) > 0)
    .sort((a, b) => b.leads - a.leads || b.firstTouchLeads - a.firstTouchLeads)

  const campaigns = tallyCampaigns(leads, clicks, 30)

  const formPages = tally(leads, (l) => (l.channel === 'manual' ? null : { key: l.formPath || '(không rõ)', label: l.formTitle ? `${l.formTitle} — ${l.formPath}` : l.formPath || '(không rõ)' }), 30)
  const landingPages = tally(leads, (l) => (l.landingPath ? { key: l.landingPath, label: l.landingPath } : null), 30)

  const byPage = new Map<string, ClickPageRow>()
  for (const c of clicks) {
    const path = pathOf(c.pagePath) || '/'
    const row = byPage.get(path) ?? { path, zalo: 0, phone: 0, messenger: 0, map: 0, total: 0 }
    row[c.channel as (typeof CLICK_KINDS)[number]] += 1
    row.total += 1
    byPage.set(path, row)
  }

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    totals: {
      leads: leads.length,
      won: leads.filter((l) => l.won).length,
      spam: period.length - leads.length,
      clicks: clicks.length,
      withCampaign: leads.filter((l) => l.utmCampaign).length,
    },
    channels,
    campaigns,
    formPages,
    landingPages,
    clickPages: [...byPage.values()].sort((a, b) => b.total - a.total).slice(0, 30),
  }
}
