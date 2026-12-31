'use server'

import { leadFormSchema } from '@/lib/cms/schema'
import { deliverToChannels } from '@/lib/leads/deliver'
import { headers } from 'next/headers'
import { countRecentLeadsByEmail, getLeadChannels, type LeadPayload } from '@/lib/leads/lead-channels'
import { assessLead, createRateLimiter, EMAIL_BURST_WINDOW_MS, isAcceptablePhone, PHONE_ERROR, TOO_MANY_MESSAGE } from '@/lib/leads/spam-guard'
import { getClientIp, hashIp } from '@/lib/security/client-ip'
import { parseAttribution } from '@/lib/attribution/attribution'
import { leadLogSummary } from '@/lib/leads/redact'
import { recordProductEngagement, requestFacts } from '@/lib/product-tags/record'

export type LeadActionState =
  | { status: 'idle' }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string[]> }
  | { status: 'success'; message: string }

/**
 * Real submission target for both the corporate and individual inquiry
 * forms. The audit flagged the previous contact form for only calling
 * `setSubmitted(true)` locally with no backend at all — this validates
 * the payload server-side and hands it to a CRM webhook so a lead
 * actually reaches an owner (Volume 01 non-negotiable: Clear Ownership).
 *
 * Delivery channels (lib/leads/lead-channels.ts): the `form_submissions`
 * table (system of record, needs SUPABASE_SERVICE_ROLE_KEY +
 * DEFAULT_WEBSITE_ID), an email to `LEADS_NOTIFY_EMAIL` via Resend, and/or
 * `LEADS_WEBHOOK_URL`. The visitor only sees
 * success when at least one channel actually accepted the lead; if none
 * is configured or all fail, they get an error with the hotline so the
 * lead is never silently lost.
 */
const SUCCESS_MESSAGE = 'Cảm ơn bạn. Chuyên viên tư vấn Minh Việt sẽ phản hồi trong thời gian sớm nhất.'
const FAILURE_MESSAGE =
  'Hệ thống đang gặp sự cố khi gửi yêu cầu. Vui lòng gọi hotline 0934 368 132 hoặc thử lại sau ít phút.'

/** Per-IP send limit for this Node process (lib/leads/spam-guard.ts). */
const ipLimiter = createRateLimiter()
const VISITOR_TEXT_KEYS = ['fullName', 'organization', 'message', 'groupSize', 'guestType', 'eventGuestCount', 'eventDate', 'eventLocation', 'eventBudget', 'stayCheckIn', 'stayCheckOut', 'stayChildAges'] as const

function textOrUndefined(value: FormDataEntryValue | null, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const v = value.replace(/\s+/g, ' ').trim()
  return v ? v.slice(0, max) : undefined
}

/** "2027-01-12" from a date box; anything else is dropped. */
function isoDateOrUndefined(value: FormDataEntryValue | null): string | undefined {
  const v = textOrUndefined(value, 10)
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined
}

/** Whole number 0…max from a number box, as text ("2"); anything else is dropped. */
function countOrUndefined(value: FormDataEntryValue | null, max: number): string | undefined {
  const v = textOrUndefined(value, 6)
  if (!v || !/^\d+$/.test(v)) return undefined
  const n = Number(v)
  return n <= max ? String(n) : undefined
}

function httpUrlOrUndefined(value: FormDataEntryValue | null): string | undefined {
  const v = textOrUndefined(value, 1000)
  if (!v) return undefined
  try {
    const url = new URL(v)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

export async function submitLeadAction(
  _prevState: LeadActionState,
  formData: FormData,
): Promise<LeadActionState> {
  const parsed = leadFormSchema.safeParse({
    intent: formData.get('intent'),
    fullName: formData.get('fullName'),
    organization: formData.get('organization') || undefined,
    email: formData.get('email'),
    phone: formData.get('phone'),
    // A select left on "Chọn nhu cầu" posts nothing: '' gets the Vietnamese "please choose" message.
    serviceInterest: formData.get('serviceInterest') ?? '',
    message: formData.get('message') || undefined,
    aiContext: formData.get('aiContext') || undefined,
  })

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Vui lòng kiểm tra lại thông tin đã nhập.',
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    }
  }

  // A bare 10-digit number (6977707939) is not a phone anyone can call back.
  if (!isAcceptablePhone(parsed.data.phone)) {
    return { status: 'error', message: 'Vui lòng kiểm tra lại thông tin đã nhập.', fieldErrors: { phone: [PHONE_ERROR] } }
  }

  // Too many sends from one IP: ask to wait, store nothing.
  const ip = getClientIp(await headers())
  if (ip && !ipLimiter.allow(ip)) {
    console.warn('[submitLeadAction] rate limited', { ipHash: hashIp(ip).slice(0, 12) })
    return { status: 'error', message: TOO_MANY_MESSAGE }
  }

  const payload: LeadPayload = {
    ...parsed.data,
    source: (formData.get('source') as string) || 'homepage',
    // Optional CRM-routing tags a landing page can attach without touching
    // `intent` (which already means "corporate vs individual" panel choice)
    // — e.g. the /tour-thiet-ke page sends landingIntent=CUSTOM_DESIGN,
    // serviceType=GROUP_TOUR so a lead can be triaged by campaign origin.
    landingIntent: (formData.get('landingIntent') as string) || undefined,
    serviceType: (formData.get('serviceType') as string) || undefined,
    audienceType: (formData.get('audienceType') as string) || undefined,
    // MICE landing's optional "Thông tin bổ sung" fields — absent (and
    // omitted from the payload) on every other form that doesn't render
    // them.
    eventGuestCount: (formData.get('eventGuestCount') as string) || undefined,
    eventDate: (formData.get('eventDate') as string) || undefined,
    eventLocation: (formData.get('eventLocation') as string) || undefined,
    eventBudget: (formData.get('eventBudget') as string) || undefined,
    // Homepage consultation form (brief items 08/09). Labels, not codes, so
    // the sales inbox reads them as the visitor saw them.
    serviceInterestLabel: textOrUndefined(formData.get('serviceInterestLabel'), 120),
    groupSize: textOrUndefined(formData.get('groupSize'), 120),
    guestType: textOrUndefined(formData.get('guestType'), 120),
    extraInterests: textOrUndefined(formData.get('extraInterests'), 300),
    // Tour ghép: the picked date, so the server can tell whether the supplier must be asked for seats.
    departureDate: isoDateOrUndefined(formData.get('departureDate')),
    // Hotel quote (audit 20/12, mục G): stay dates, rooms and guests. Kept in
    // the lead's payload JSON like the MICE fields above (no new column).
    stayCheckIn: isoDateOrUndefined(formData.get('stayCheckIn')),
    stayCheckOut: isoDateOrUndefined(formData.get('stayCheckOut')),
    stayRooms: countOrUndefined(formData.get('stayRooms'), 200),
    stayAdults: countOrUndefined(formData.get('stayAdults'), 1000),
    stayChildren: countOrUndefined(formData.get('stayChildren'), 500),
    stayChildAges: textOrUndefined(formData.get('stayChildAges'), 120),
    // Added by useLeadForm in the browser (never typed by the visitor):
    // the page they were on and where they came from. Length-capped and
    // schema-checked because a bot can post anything here.
    pageUrl: httpUrlOrUndefined(formData.get('pageUrl')),
    pageTitle: textOrUndefined(formData.get('pageTitle'), 200),
    attribution: parseAttribution(formData.get('attribution')) ?? undefined,
    sessionId: textOrUndefined(formData.get('sessionId'), 100),
    submittedAt: new Date().toISOString(),
    // "Đồng ý nhận tin" box (components/forms/marketing-consent-field.tsx).
    // Only an explicit tick counts; the sentence shown is kept as proof.
    consentMarketing: formData.get('consentMarketing') === 'yes',
    consentText: formData.get('consentMarketing') === 'yes' ? textOrUndefined(formData.get('consentText'), 500) : undefined,
  }

  // Spam checks (honeypot, fill time, same email burst, keyboard-mash text,
  // 1970 dates). Spam is stored as SPAM with no Telegram/email, and the
  // visitor sees the normal thank-you so a bot learns nothing.
  const fillMsRaw = Number(formData.get('fillMs'))
  const verdict = assessLead({
    honeypot: typeof formData.get('website') === 'string' ? (formData.get('website') as string) : '',
    fillMs: formData.get('fillMs') !== null && Number.isFinite(fillMsRaw) ? fillMsRaw : null,
    // Only what the visitor typed (not our own codes like CUSTOM_DESIGN).
    texts: VISITOR_TEXT_KEYS.map((key) => payload[key]).filter((v): v is string => typeof v === 'string'),
    recentSameEmail: await countRecentLeadsByEmail(payload.email, EMAIL_BURST_WINDOW_MS),
    now: new Date(),
  })
  const ipHash = ip ? hashIp(ip) : null

  if (verdict.spam) {
    const spamResult = await deliverToChannels(getLeadChannels({ spamReasons: verdict.reasons, ipHash }), payload)
    console.warn('[submitLeadAction] auto-marked as spam', { reasons: verdict.reasons, stored: spamResult.status === 'delivered' })
    return { status: 'success', message: SUCCESS_MESSAGE }
  }

  const result = await deliverToChannels(getLeadChannels({ ipHash }), payload)

  if (result.status === 'delivered') {
    // A real (non-spam) request sent from a product page: one "quan tâm" for
    // that product (migrations/0070). The lead row itself gets the product
    // from its source_url (trigger set_lead_product_from_source).
    await recordProductEngagement('interest', payload.pageUrl, requestFacts(await headers(), ip))
    if (result.failed.length > 0) {
      console.error('[submitLeadAction] lead delivered, but some channels failed', { delivered: result.delivered, failed: result.failed })
    }
    return { status: 'success', message: SUCCESS_MESSAGE }
  }

  // Not delivered anywhere. Log a masked summary (never the visitor's name,
  // full phone/email or message: lib/leads/redact.ts) and tell the visitor
  // the truth, with the hotline, instead of a success nobody will act on.
  console.error(
    result.status === 'not_configured'
      ? '[submitLeadAction] LEAD NOT DELIVERED: no lead channel configured (set SUPABASE_SERVICE_ROLE_KEY + DEFAULT_WEBSITE_ID, RESEND_API_KEY + LEADS_NOTIFY_EMAIL, and/or LEADS_WEBHOOK_URL)'
      : '[submitLeadAction] LEAD NOT DELIVERED: every lead channel failed',
    { ...(result.status === 'failed' && { failed: result.failed }), lead: leadLogSummary(payload) },
  )
  return { status: 'error', message: FAILURE_MESSAGE }
}
