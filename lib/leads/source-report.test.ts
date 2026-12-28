import { describe, expect, it } from 'vitest'
import { buildSourceReport, parseReportRange, pathOf, rangeBounds, rowToReportLead, type ReportClick } from '@/lib/leads/source-report'

const NOW = new Date('2026-12-15T05:00:00Z') // 12:00 15/12 giờ Việt Nam

const row = (over: Record<string, unknown> = {}) => ({
  submitted_at: '2026-12-10T03:00:00Z',
  status: 'NEW',
  sales_stage: 'new',
  first_channel: 'google_search',
  last_channel: 'facebook',
  utm_source: 'Facebook',
  utm_medium: 'social',
  utm_campaign: 'ha-long-thang-12',
  source_url: 'https://www.minhviettravel.com/tour-ghep-trong-nuoc/ha-long?utm_source=facebook',
  page_title: 'Hạ Long 2N1Đ',
  last_touch: { landingPath: '/tour-ghep-trong-nuoc/ha-long?utm_source=facebook' },
  ...over,
})

describe('ranges', () => {
  it('parses and defaults to 30 days', () => {
    expect(parseReportRange('7')).toBe('7')
    expect(parseReportRange('abc')).toBe('30')
  })
  it('uses Vietnam month boundaries', () => {
    expect(rangeBounds('thang-nay', NOW).from.toISOString()).toBe('2026-11-30T17:00:00.000Z')
    const prev = rangeBounds('thang-truoc', NOW)
    expect(prev.from.toISOString()).toBe('2026-10-31T17:00:00.000Z')
    expect(prev.to.toISOString()).toBe('2026-11-30T17:00:00.000Z')
    expect(rangeBounds('thang-truoc', new Date('2026-01-10T00:00:00Z')).from.toISOString()).toBe('2025-11-30T17:00:00.000Z')
  })
})

describe('rowToReportLead', () => {
  it('strips query strings from pages and normalises UTM', () => {
    const l = rowToReportLead(row())
    expect(l.formPath).toBe('/tour-ghep-trong-nuoc/ha-long')
    expect(l.landingPath).toBe('/tour-ghep-trong-nuoc/ha-long')
    expect(l.utmSource).toBe('facebook')
    expect(l.channel).toBe('facebook')
    expect(l.firstChannel).toBe('google_search')
  })
  it('marks staff-entered leads as manual', () => {
    expect(rowToReportLead(row({ source_label: 'Zalo cá nhân - Lan' })).channel).toBe('manual')
    expect(rowToReportLead(row({ form_source: 'manual-entry' })).firstChannel).toBe('manual')
  })
  it('falls back to direct for unknown channels', () => {
    expect(rowToReportLead(row({ last_channel: 'xyz', first_channel: null })).channel).toBe('direct')
  })
  it('pathOf handles bad input', () => {
    expect(pathOf('')).toBe('')
    expect(pathOf('/a?b=1')).toBe('/a')
  })
})

describe('buildSourceReport', () => {
  const leads = [
    rowToReportLead(row()),
    rowToReportLead(row({ sales_stage: 'won' })),
    rowToReportLead(row({ last_channel: 'google_search', utm_source: null, utm_medium: null, utm_campaign: null, source_url: 'https://www.minhviettravel.com/contact', page_title: 'Liên hệ', last_touch: { landingPath: '/' } })),
    rowToReportLead(row({ status: 'SPAM' })),
    rowToReportLead(row({ duplicate_of: 'abc' })),
    rowToReportLead(row({ submitted_at: '2026-10-01T00:00:00Z' })),
  ]
  const clicks: ReportClick[] = [
    { createdAt: '2026-12-11T00:00:00Z', channel: 'zalo', pagePath: '/tour-ghep-trong-nuoc/ha-long', lastChannel: 'facebook', utmSource: 'facebook', utmMedium: 'social', utmCampaign: 'ha-long-thang-12' },
    { createdAt: '2026-12-11T00:00:00Z', channel: 'phone', pagePath: '/', lastChannel: '', utmSource: 'google.com', utmCampaign: '' },
    { createdAt: '2026-12-11T00:00:00Z', channel: 'contact_form', pagePath: '/', lastChannel: '' },
    { createdAt: '2026-09-01T00:00:00Z', channel: 'zalo', pagePath: '/', lastChannel: 'facebook' },
  ]
  const r = buildSourceReport(leads, clicks, '30', NOW)

  it('counts only real, non-merged leads inside the period', () => {
    expect(r.totals).toEqual({ leads: 3, won: 1, spam: 1, clicks: 2, withCampaign: 2 })
  })
  it('does not call a referrer host a campaign', () => {
    const google = rowToReportLead(row({ last_channel: 'google_search', utm_source: 'google.com', utm_medium: null, utm_campaign: null }))
    const report = buildSourceReport([google], [], '30', NOW)
    expect(report.totals.withCampaign).toBe(0)
    expect(report.campaigns).toEqual([])
  })
  it('groups by channel with clicks', () => {
    const fb = r.channels.find((c) => c.channel === 'facebook')!
    expect(fb).toMatchObject({ leads: 2, won: 1, firstTouchLeads: 0, clicks: { zalo: 1, phone: 0, messenger: 0, map: 0 } })
    const gg = r.channels.find((c) => c.channel === 'google_search')!
    expect(gg).toMatchObject({ leads: 1, firstTouchLeads: 3 })
    expect(r.channels.find((c) => c.channel === 'direct')!.clicks.phone).toBe(1)
    expect(r.channels.some((c) => c.channel === 'tiktok')).toBe(false)
  })
  it('groups campaigns, landing pages, form pages and click pages', () => {
    expect(r.campaigns).toEqual([{ key: 'ha-long-thang-12|facebook|social', label: 'ha-long-thang-12 · facebook / social', leads: 2, won: 1, clicks: 1 }])
    expect(r.landingPages[0]).toMatchObject({ key: '/tour-ghep-trong-nuoc/ha-long', leads: 2 })
    expect(r.formPages.map((p) => p.key)).toEqual(['/tour-ghep-trong-nuoc/ha-long', '/contact'])
    expect(r.clickPages).toEqual([
      { path: '/tour-ghep-trong-nuoc/ha-long', zalo: 1, phone: 0, messenger: 0, map: 0, total: 1 },
      { path: '/', zalo: 0, phone: 1, messenger: 0, map: 0, total: 1 },
    ])
  })
})
