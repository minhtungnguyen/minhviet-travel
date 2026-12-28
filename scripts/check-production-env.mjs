import { r2Config } from '../lib/media/r2.mjs'

/**
 * Build-time guard for the env vars whose absence silently loses data or
 * breaks user flows in production (rather than crashing loudly).
 * Called from next.config.mjs during `next build`.
 *
 * Enforced (errors fail the build) only for a production deployment:
 * VERCEL_ENV=production, or ENFORCE_PRODUCTION_ENV=1 for non-Vercel
 * hosts. Preview/local builds just print the same findings as warnings.
 */

const EMAIL_LIST_RE = /^\s*[^\s@,]+@[^\s@,]+\.[^\s@,]+\s*(,\s*[^\s@,]+@[^\s@,]+\.[^\s@,]+\s*)*$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isUrl(value) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/** @param {Record<string, string | undefined>} env */
export function checkProductionEnv(env) {
  const errors = []
  const warnings = []

  const leadDb =
    isUrl(env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
    Boolean(env.SUPABASE_SERVICE_ROLE_KEY) &&
    UUID_RE.test(env.DEFAULT_WEBSITE_ID ?? '')
  const leadWebhook = isUrl(env.LEADS_WEBHOOK_URL)
  const leadEmail = Boolean(env.RESEND_API_KEY) && EMAIL_LIST_RE.test(env.LEADS_NOTIFY_EMAIL ?? '')
  const leadTelegram = Boolean(env.TELEGRAM_BOT_TOKEN) && /^-?\d+$|^@\w+$/.test(env.TELEGRAM_CHAT_ID ?? '')

  if (env.LEADS_WEBHOOK_URL && !leadWebhook) errors.push('LEADS_WEBHOOK_URL is set but is not a valid http(s) URL.')
  if (env.LEADS_NOTIFY_EMAIL && !EMAIL_LIST_RE.test(env.LEADS_NOTIFY_EMAIL)) errors.push('LEADS_NOTIFY_EMAIL is not a valid (comma-separated) email list.')
  if (env.LEADS_NOTIFY_EMAIL && !env.RESEND_API_KEY) errors.push('LEADS_NOTIFY_EMAIL is set but RESEND_API_KEY is missing, so no lead email would be sent.')
  if (env.TELEGRAM_BOT_TOKEN && !env.TELEGRAM_CHAT_ID) errors.push('TELEGRAM_BOT_TOKEN is set but TELEGRAM_CHAT_ID is missing, so no Telegram alert would be sent.')
  if (env.TELEGRAM_CHAT_ID && !leadTelegram) errors.push('TELEGRAM_CHAT_ID must be a numeric chat id (e.g. -1001234567890) or @channelname, with TELEGRAM_BOT_TOKEN set.')
  if (env.TELEGRAM_OPS_CHAT_ID && !/^-?\d+$|^@\w+$/.test(env.TELEGRAM_OPS_CHAT_ID)) errors.push('TELEGRAM_OPS_CHAT_ID must be a numeric chat id (e.g. -1001234567890) or @channelname.')
  if (leadTelegram && !env.TELEGRAM_OPS_CHAT_ID) warnings.push('TELEGRAM_OPS_CHAT_ID is not set: the 7:30 workflow bulletin and AI Import alerts go to the lead group (TELEGRAM_CHAT_ID).')
  if (!env.TELEGRAM_BOT_TOKEN && !env.TELEGRAM_CHAT_ID) warnings.push('TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are not set: new leads will not ring the sales Telegram group.')
  if (!leadDb && !leadWebhook && !leadEmail && !leadTelegram) {
    errors.push(
      'No lead channel configured: set NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY + SUPABASE_SERVICE_ROLE_KEY + DEFAULT_WEBSITE_ID (saves leads to form_submissions), RESEND_API_KEY + LEADS_NOTIFY_EMAIL (emails leads), and/or LEADS_WEBHOOK_URL. Without one, every contact-form lead fails.',
    )
    // Say exactly which piece is missing (names only, never values), so a
    // half-configured channel can be fixed from the build log alone.
    const missing = []
    if (!isUrl(env.NEXT_PUBLIC_SUPABASE_URL)) missing.push('NEXT_PUBLIC_SUPABASE_URL (missing or not an https URL)')
    if (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push('NEXT_PUBLIC_SUPABASE_ANON_KEY (missing)')
    if (!env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY (missing)')
    if (!UUID_RE.test(env.DEFAULT_WEBSITE_ID ?? '')) {
      missing.push(
        env.DEFAULT_WEBSITE_ID
          ? `DEFAULT_WEBSITE_ID (set but not a bare uuid: ${env.DEFAULT_WEBSITE_ID.length} chars, expected 36, no quotes or spaces)`
          : 'DEFAULT_WEBSITE_ID (missing)',
      )
    }
    errors.push(`Database lead channel is incomplete. Fix: ${missing.join('; ')}.`)
    if (env.RESEND_API_KEY && !env.LEADS_NOTIFY_EMAIL) errors.push('RESEND_API_KEY is set but LEADS_NOTIFY_EMAIL is missing, so the email lead channel is off too.')
  }

  if (!isUrl(env.APP_URL)) {
    errors.push('APP_URL is missing or invalid: password-reset emails would link to http://localhost:3000.')
  }

  // Newsletter (lib/leads/newsletter-channels.ts): sales email, Telegram or a webhook.
  const newsletterChannel = (env.RESEND_API_KEY && env.LEADS_NOTIFY_EMAIL) || (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) || env.NEWSLETTER_WEBHOOK_URL
  if (!newsletterChannel) {
    warnings.push('No newsletter channel (RESEND_API_KEY + LEADS_NOTIFY_EMAIL, TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID, or NEWSLETTER_WEBHOOK_URL): the footer newsletter form will show an error to visitors.')
  } else if (env.NEWSLETTER_WEBHOOK_URL && !isUrl(env.NEWSLETTER_WEBHOOK_URL)) {
    errors.push('NEWSLETTER_WEBHOOK_URL is set but is not a valid http(s) URL.')
  }

  // Public photos on Cloudflare R2 (lib/media/media-store.ts). Half a setup would silently stay on Supabase.
  const r2Names = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_PUBLIC_BUCKET']
  if (r2Names.some((name) => env[name]) || env.MEDIA_STORE === 'r2') {
    if (!r2Config(env)) warnings.push(`R2 is only partly set up, photos stay on Supabase. Check: ${r2Names.join(', ')}.`)
  }

  return { errors, warnings }
}

/** @param {Record<string, string | undefined>} env */
export function isProductionDeploy(env) {
  return env.VERCEL_ENV === 'production' || env.ENFORCE_PRODUCTION_ENV === '1'
}

/**
 * Prints findings and throws (failing `next build`) on errors in a production deploy.
 * @param {Record<string, string | undefined>} [env]
 */
export function assertProductionEnv(env = process.env) {
  // next build loads next.config in several worker processes; they inherit
  // this marker, so the findings are printed once.
  if (env === process.env && process.env.__MV_ENV_CHECKED === '1') return
  const { errors, warnings } = checkProductionEnv(env)
  const enforce = isProductionDeploy(env)

  for (const w of warnings) console.warn(`[env-check] warning: ${w}`)
  for (const e of errors) console[enforce ? 'error' : 'warn'](`[env-check] ${enforce ? 'error' : 'warning (not enforced outside production)'}: ${e}`)

  if (env === process.env) process.env.__MV_ENV_CHECKED = '1'
  if (enforce && errors.length > 0) {
    throw new Error(`[env-check] Production build blocked by ${errors.length} environment problem(s). See messages above.`)
  }
}
