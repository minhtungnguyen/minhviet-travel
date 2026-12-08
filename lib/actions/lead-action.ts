'use server'

import { leadFormSchema } from '@/lib/cms/schema'
import { deliverToChannels } from '@/lib/leads/deliver'
import { getLeadChannels, type LeadPayload } from '@/lib/leads/lead-channels'
import { parseAttribution } from '@/lib/attribution/attribution'
import { leadLogSummary } from '@/lib/leads/redact'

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

function textOrUndefined(value: FormDataEntryValue | null, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const v = value.replace(/\s+/g, ' ').trim()
  return v ? v.slice(0, max) : undefined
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

  const result = await deliverToChannels(getLeadChannels(), payload)

  if (result.status === 'delivered') {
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
