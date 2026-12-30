import {
  CONNECT_CHANNELS,
  ORGANIZATION_ADDRESS,
  ORGANIZATION_ADDRESS_LOCALITY,
  ORGANIZATION_EMAIL,
  ORGANIZATION_NAME,
  ORGANIZATION_PHONE_DISPLAY,
  ORGANIZATION_SAME_AS,
  ORGANIZATION_STREET_ADDRESS,
} from '@/constants/seo'

/**
 * Company facts shown on every page (hotline, address, Zalo, social
 * links, QR channels, headline figures).
 *
 * Source of truth: Admin → Cài đặt (`setting_definitions` /
 * `setting_values`, PUBLIC keys only, ORGANIZATION scope). The values in
 * `constants/seo.ts` are only the fallback used when the database is not
 * reachable or a key has not been filled in yet — like a spare key kept
 * in a drawer, not the key you use every day.
 */

export type SiteChannelId = 'zalo-tu-van' | 'zalo-cong-dong' | 'zalo-oa' | 'fanpage' | 'van-phong'

export interface SiteChannel {
  id: SiteChannelId
  label: string
  description: string
  href: string
  /** Image URL (data URI generated from `href`, or the static /public/qr fallback). */
  qr: string
}

export interface SiteStats {
  enterpriseClients: number
  travelersThousands: number
  partners: number
}

/**
 * Confirmed company milestones (brief item 02). Shown as dates, never as
 * a "N năm" count: a count goes stale every year and the brand's age is
 * not something Minh Việt wants published.
 */
export interface CompanyFacts {
  /** Company founding date, "dd/mm/yyyy" (18/11/2013). */
  foundedDate: string
  /** Year the Minh Việt Travel brand started (2022). */
  brandSinceYear: string
  /** Date the domestic tour-operator licence was issued, "dd/mm/yyyy". Empty = not shown. */
  travelLicenseDate: string
  /** Public PDF of the company profile. Empty = no download button anywhere. */
  capabilityProfileUrl: string
  /** Text on the download button. */
  capabilityProfileLabel: string
  /** Registered head office, exactly as on the business registration certificate. Empty = not shown. */
  headOfficeAddress: string
  /** Tax code = business registration number (mã số doanh nghiệp). Empty = not shown. */
  taxCode: string
}

export interface SiteInfo {
  legalName: string
  company: CompanyFacts
  hotline: { display: string; tel: string }
  hotlineSecondary: { display: string; tel: string } | null
  landline: { display: string; tel: string } | null
  email: string
  address: string
  streetAddress: string
  locality: string
  websiteDisplay: string
  /** When the hotline answers, e.g. "24/7". */
  supportHours: string
  /** Office opening hours, e.g. "Thứ 2 – Thứ 7: 07:30–11:30, 14:00–18:00". */
  officeHours: string
  zaloChatUrl: string
  facebookUrl: string
  youtubeUrl: string
  linkedinUrl: string
  /** m.me link for the Messenger button. Empty = button hidden. */
  messengerUrl: string
  tiktokUrl: string
  googleBusinessUrl: string
  /** Office GPS for JSON-LD and the map. Null = not filled in yet. */
  geo: { latitude: number; longitude: number } | null
  /** Places served, for JSON-LD `areaServed`. */
  areaServed: string[]
  channels: SiteChannel[]
  stats: SiteStats
  /** Sentence next to the "Đồng ý nhận tin" box on every public form (Admin → Cài đặt → Yêu cầu tư vấn). */
  consentMarketingText: string
  /** Ảnh chia sẻ mặc định (Zalo/Facebook) cho trang không có ảnh riêng. Rỗng = dùng thẻ thương hiệu tự vẽ. */
  defaultOgImage: string
}

/** Setting key → where it lands in `SiteInfo`. Keep in sync with database/seeds/0016_site_info_settings.sql. */
export const SITE_INFO_KEYS = {
  legalName: 'company.legal_name',
  foundedDate: 'company.founded_date',
  brandSinceYear: 'company.brand_since_year',
  travelLicenseDate: 'company.travel_license_date',
  capabilityProfileUrl: 'company.capability_profile_url',
  capabilityProfileLabel: 'company.capability_profile_label',
  headOfficeAddress: 'company.head_office_address',
  taxCode: 'company.tax_code',
  hotline: 'company.hotline',
  hotlineSecondary: 'company.hotline_secondary',
  landline: 'company.landline',
  email: 'company.email',
  address: 'company.address',
  streetAddress: 'company.street_address',
  locality: 'company.address_locality',
  websiteDisplay: 'company.website_display',
  supportHours: 'website.support_hours',
  officeHours: 'company.office_hours',
  defaultOgImage: 'seo.default_og_image',
  zaloChatUrl: 'company.social_zalo',
  zaloGroupUrl: 'company.zalo_group_url',
  zaloOaUrl: 'company.zalo_oa_url',
  facebookUrl: 'company.social_facebook',
  youtubeUrl: 'company.social_youtube',
  linkedinUrl: 'company.social_linkedin',
  messengerUrl: 'company.messenger_url',
  tiktokUrl: 'company.social_tiktok',
  googleBusinessUrl: 'google.business_profile_url',
  geo: 'company.geo_coordinates',
  areaServed: 'company.area_served',
  mapUrl: 'company.map_url',
  enterpriseClients: 'stats.enterprise_clients',
  travelersThousands: 'stats.travelers_thousands',
  partners: 'stats.partners',
  consentMarketingText: 'leads.consent_marketing_text',
} as const

export const SITE_INFO_SETTING_KEYS: string[] = Object.values(SITE_INFO_KEYS)

const channel = (id: SiteChannelId) => {
  const found = CONNECT_CHANNELS.find((c) => c.id === id)
  if (!found) throw new Error(`Unknown channel ${id}`)
  return found
}

/** Digits only, with Vietnam's leading 0 turned into +84: "0934 368 132" → "+84934368132". */
export function toTel(display: string): string {
  const digits = display.replace(/[^\d+]/g, '')
  if (digits.startsWith('+')) return digits
  if (digits.startsWith('84')) return `+${digits}`
  if (digits.startsWith('0')) return `+84${digits.slice(1)}`
  return digits
}

/** A phone number a person could actually dial: 8+ digits and no placeholder letters like "1900 xxxx". */
export function isDialable(display: string): boolean {
  return /^[\d\s().+-]+$/.test(display) && display.replace(/\D/g, '').length >= 8
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

const phone = (display: string) => ({ display, tel: toTel(display) })

/**
 * "20.8461, 106.6880" (what Google Maps copies on right-click) →
 * { latitude, longitude }. Null when empty or not a valid coordinate.
 */
export function parseCoordinates(value: string): { latitude: number; longitude: number } | null {
  const match = value.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/)
  if (!match) return null
  const latitude = Number(match[1])
  const longitude = Number(match[2])
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  return { latitude, longitude }
}

/** "Hải Phòng, Duyên hải Bắc Bộ; Việt Nam" → ["Hải Phòng", "Duyên hải Bắc Bộ", "Việt Nam"]. */
export function parseList(value: string): string[] {
  return value
    .split(/[,;\n]/)
    .map((v) => v.trim())
    .filter((v) => v !== '')
    .slice(0, 20)
}

/** "18/11/2013" (or 18-11-2013). */
export function isDayMonthYear(value: string): boolean {
  const m = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (!m) return false
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

/** "18/11/2013" → "2013-11-18" (schema.org foundingDate). Empty when not a valid date. */
export function toIsoDate(value: string): string {
  if (!isDayMonthYear(value)) return ''
  const [d, m, y] = value.split(/[/.-]/)
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}

/** "18/11/2013" → "2013". */
export function yearOf(value: string): string {
  return value.match(/(\d{4})$/)?.[1] ?? ''
}

/** Hosts of personal cloud drives: a profile link there can be revoked, needs sign-in, or exposes the owner's drive. */
const PERSONAL_DRIVE_HOSTS = /(^|\.)(drive\.google\.com|docs\.google\.com|dropbox\.com|onedrive\.live\.com|1drv\.ms|sharepoint\.com|icloud\.com|mega\.nz)$/i

/**
 * A company-profile link the site may offer for download: a .pdf on this
 * site ("/ho-so-nang-luc.pdf") or on any https host except personal drives.
 */
export function isPublicPdfUrl(value: string): boolean {
  if (value.startsWith('/') && !value.startsWith('//')) return /\.pdf$/i.test(value.split(/[?#]/)[0])
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false
    if (PERSONAL_DRIVE_HOSTS.test(url.hostname)) return false
    return /\.pdf$/i.test(url.pathname)
  } catch {
    return false
  }
}

const isMessengerUrl = (v: string) => /^https:\/\/(m\.me|(www\.)?messenger\.com|(www\.)?facebook\.com)\//.test(v)

export const SITE_INFO_FALLBACK: SiteInfo = {
  legalName: ORGANIZATION_NAME,
  company: {
    foundedDate: '18/11/2013',
    brandSinceYear: '2022',
    travelLicenseDate: '08/07/2022',
    // Full company profile PDF shipped in public/ (Minh Việt's decision, 30/11/2026).
    capabilityProfileUrl: '/ho-so-nang-luc/ho-so-nang-luc-minh-viet-travel.pdf',
    capabilityProfileLabel: 'Tải hồ sơ năng lực',
    // Giấy chứng nhận đăng ký doanh nghiệp, đăng ký thay đổi lần 4 ngày 22/09/2026.
    headOfficeAddress: 'Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng',
    taxCode: '0201320592',
  },
  hotline: phone(ORGANIZATION_PHONE_DISPLAY),
  hotlineSecondary: phone('0973 421 858'),
  landline: phone('(0225) 662 7777'),
  email: ORGANIZATION_EMAIL,
  address: ORGANIZATION_ADDRESS,
  streetAddress: ORGANIZATION_STREET_ADDRESS,
  locality: ORGANIZATION_ADDRESS_LOCALITY,
  websiteDisplay: 'www.minhviettravel.com',
  supportHours: '24/7',
  officeHours: 'Thứ 2 – Thứ 7: 07:30–11:30, 14:00–18:00',
  zaloChatUrl: channel('zalo-tu-van').href,
  facebookUrl: channel('fanpage').href,
  youtubeUrl: '',
  linkedinUrl: '',
  messengerUrl: '',
  tiktokUrl: '',
  googleBusinessUrl: '',
  geo: null,
  areaServed: ['Hải Phòng', 'Duyên hải Bắc Bộ', 'Việt Nam'],
  channels: CONNECT_CHANNELS.map((c) => ({ ...c })),
  stats: { enterpriseClients: 50, travelersThousands: 10, partners: 150 },
  defaultOgImage: '',
  consentMarketingText: 'Tôi đồng ý nhận thông tin ưu đãi và tour mới từ Minh Việt Travel qua email, Zalo hoặc điện thoại. Tôi có thể hủy bất cứ lúc nào.',
}

// Unused in the fallback on purpose: ORGANIZATION_SAME_AS still lists the
// YouTube/LinkedIn handles for JSON-LD, but the footer must not link to a
// channel nobody has confirmed. Admin fills them in when they exist.
void ORGANIZATION_SAME_AS

/**
 * Builds `SiteInfo` from raw setting values (key → JSON value).
 *
 * Every field is checked on its own: an empty, wrong-typed or
 * placeholder value ("1900 xxxx", a URL without https://) keeps the
 * fallback for that one field instead of breaking the page. Returns the
 * keys it ignored so the caller can log them.
 */
export function buildSiteInfo(
  values: Record<string, unknown>,
  fallback: SiteInfo = SITE_INFO_FALLBACK,
): { info: SiteInfo; ignored: string[] } {
  const ignored: string[] = []

  const text = (key: string, current: string, check?: (v: string) => boolean): string => {
    if (!(key in values)) return current
    const raw = values[key]
    if (typeof raw !== 'string') {
      ignored.push(key)
      return current
    }
    const v = raw.trim()
    if (v === '') return current
    if (check && !check(v)) {
      ignored.push(key)
      return current
    }
    return v
  }

  /** Optional fields: an explicit empty string means "hide it". */
  const optionalText = (key: string, current: string, check?: (v: string) => boolean): string => {
    if (!(key in values)) return current
    const raw = values[key]
    if (typeof raw === 'string' && raw.trim() === '') return ''
    return text(key, current, check)
  }

  const optionalPhone = (key: string, current: SiteInfo['landline']) => {
    if (!(key in values)) return current
    const raw = values[key]
    if (typeof raw === 'string' && raw.trim() === '') return null
    const v = text(key, current?.display ?? '', isDialable)
    return v ? phone(v) : current
  }

  const count = (key: string, current: number): number => {
    if (!(key in values)) return current
    const raw = values[key]
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
    if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) {
      if (raw !== null && raw !== '' && raw !== 0) ignored.push(key)
      return current
    }
    return n
  }

  const K = SITE_INFO_KEYS
  const zaloChatUrl = text(K.zaloChatUrl, fallback.zaloChatUrl, isHttpUrl)
  const facebookUrl = text(K.facebookUrl, fallback.facebookUrl, isHttpUrl)

  const channelHref: Record<SiteChannelId, string> = {
    'zalo-tu-van': zaloChatUrl,
    'zalo-cong-dong': optionalText(K.zaloGroupUrl, fallback.channels.find((c) => c.id === 'zalo-cong-dong')?.href ?? '', isHttpUrl),
    'zalo-oa': optionalText(K.zaloOaUrl, fallback.channels.find((c) => c.id === 'zalo-oa')?.href ?? '', isHttpUrl),
    fanpage: facebookUrl,
    'van-phong': optionalText(K.mapUrl, fallback.channels.find((c) => c.id === 'van-phong')?.href ?? '', isHttpUrl),
  }

  const info: SiteInfo = {
    legalName: text(K.legalName, fallback.legalName),
    company: {
      foundedDate: text(K.foundedDate, fallback.company.foundedDate, isDayMonthYear),
      brandSinceYear: text(K.brandSinceYear, fallback.company.brandSinceYear, (v) => /^(19|20)\d{2}$/.test(v)),
      travelLicenseDate: optionalText(K.travelLicenseDate, fallback.company.travelLicenseDate, isDayMonthYear),
      capabilityProfileUrl: optionalText(K.capabilityProfileUrl, fallback.company.capabilityProfileUrl, isPublicPdfUrl),
      capabilityProfileLabel: text(K.capabilityProfileLabel, fallback.company.capabilityProfileLabel),
      headOfficeAddress: optionalText(K.headOfficeAddress, fallback.company.headOfficeAddress),
      taxCode: optionalText(K.taxCode, fallback.company.taxCode, (v) => /^\d{10}(-\d{3})?$/.test(v)),
    },
    hotline: phone(text(K.hotline, fallback.hotline.display, isDialable)),
    hotlineSecondary: optionalPhone(K.hotlineSecondary, fallback.hotlineSecondary),
    landline: optionalPhone(K.landline, fallback.landline),
    email: text(K.email, fallback.email, (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),
    address: text(K.address, fallback.address),
    streetAddress: text(K.streetAddress, fallback.streetAddress),
    locality: text(K.locality, fallback.locality),
    websiteDisplay: text(K.websiteDisplay, fallback.websiteDisplay),
    supportHours: text(K.supportHours, fallback.supportHours),
    officeHours: optionalText(K.officeHours, fallback.officeHours),
    zaloChatUrl,
    facebookUrl,
    youtubeUrl: optionalText(K.youtubeUrl, fallback.youtubeUrl, isHttpUrl),
    linkedinUrl: optionalText(K.linkedinUrl, fallback.linkedinUrl, isHttpUrl),
    messengerUrl: optionalText(K.messengerUrl, fallback.messengerUrl, isMessengerUrl),
    tiktokUrl: optionalText(K.tiktokUrl, fallback.tiktokUrl, isHttpUrl),
    googleBusinessUrl: optionalText(K.googleBusinessUrl, fallback.googleBusinessUrl, isHttpUrl),
    geo: (() => {
      const raw = optionalText(K.geo, '', (v) => parseCoordinates(v) !== null)
      return raw ? parseCoordinates(raw) : fallback.geo
    })(),
    areaServed: (() => {
      const raw = text(K.areaServed, '')
      return raw ? parseList(raw) : fallback.areaServed
    })(),
    channels: fallback.channels
      .map((c) => {
        const href = channelHref[c.id]
        // A changed link must not keep showing the old printed QR.
        return { ...c, href, qr: href === c.href ? c.qr : '' }
      })
      .filter((c) => c.href !== ''),
    stats: {
      enterpriseClients: count(K.enterpriseClients, fallback.stats.enterpriseClients),
      travelersThousands: count(K.travelersThousands, fallback.stats.travelersThousands),
      partners: count(K.partners, fallback.stats.partners),
    },
    consentMarketingText: text(K.consentMarketingText, fallback.consentMarketingText, (v) => v.length <= 500),
    defaultOgImage: optionalText(K.defaultOgImage, fallback.defaultOgImage, (v) => isHttpUrl(v) || /^\/[^/\s]/.test(v)),
  }
  return { info, ignored }
}
