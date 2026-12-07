/**
 * Log-safe summaries of public submissions (audit nền tảng 2030, backlog
 * B-01). Server logs (Vercel) are readable by anyone with project access
 * and are kept outside the database's RLS, so they must never carry a
 * visitor's name, full phone number, full email or free-text message.
 *
 * Trade-off: when every channel fails, the lead can no longer be rebuilt
 * from the log line alone. The visitor is shown the hotline instead
 * (lead-action FAILURE_MESSAGE), and the masked hints below are enough to
 * match a follow-up call to the failed attempt.
 */

/** `0934368132` -> `***132`; anything shorter than 3 digits -> `***`. */
export function maskPhone(phone: string | undefined | null): string | undefined {
  if (!phone) return undefined
  const digits = phone.replace(/\D/g, '')
  return `***${digits.slice(-3)}`
}

/** `ten@gmail.com` -> `***@gmail.com`. */
export function maskEmail(email: string | undefined | null): string | undefined {
  if (!email) return undefined
  const at = email.lastIndexOf('@')
  return at >= 0 ? `***${email.slice(at).toLowerCase()}` : '***'
}

function pathOnly(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    return new URL(url).pathname
  } catch {
    return undefined
  }
}

export type LeadLogInput = {
  intent?: string
  source?: string
  serviceInterest?: string
  serviceType?: string
  landingIntent?: string
  phone?: string
  email?: string
  pageUrl?: string
  sessionId?: string
  submittedAt?: string
  message?: string
}

export function leadLogSummary(lead: LeadLogInput) {
  return {
    intent: lead.intent,
    source: lead.source,
    serviceInterest: lead.serviceInterest,
    serviceType: lead.serviceType,
    landingIntent: lead.landingIntent,
    page: pathOnly(lead.pageUrl),
    sessionId: lead.sessionId,
    submittedAt: lead.submittedAt,
    phone: maskPhone(lead.phone),
    email: maskEmail(lead.email),
    hasMessage: Boolean(lead.message),
  }
}

export function subscriptionLogSummary(subscription: { email?: string; subscribedAt?: string }) {
  return { email: maskEmail(subscription.email), subscribedAt: subscription.subscribedAt }
}
