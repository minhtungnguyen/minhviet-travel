import { describe, expect, it } from 'vitest'
import { assertProductionEnv, checkProductionEnv } from './check-production-env.mjs'

const DB = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  DEFAULT_WEBSITE_ID: '00000000-0000-4000-8000-000000000003',
}
const BASE = { APP_URL: 'https://minhviettravel.com', NEWSLETTER_WEBHOOK_URL: 'https://hooks.example.com/n' }

describe('checkProductionEnv', () => {
  it('errors when no lead channel is configured', () => {
    expect(checkProductionEnv({ ...BASE }).errors.join()).toMatch(/No lead channel configured/)
  })

  it('accepts the database channel alone', () => {
    expect(checkProductionEnv({ ...BASE, ...DB }).errors).toEqual([])
  })

  it('accepts the webhook channel alone', () => {
    expect(checkProductionEnv({ ...BASE, LEADS_WEBHOOK_URL: 'https://hooks.example.com/l' }).errors).toEqual([])
  })

  it('accepts the email channel alone', () => {
    expect(checkProductionEnv({ ...BASE, RESEND_API_KEY: 're_x', LEADS_NOTIFY_EMAIL: 'minhvietbooking@gmail.com' }).errors).toEqual([])
  })

  it('flags a notify email without a Resend key', () => {
    expect(checkProductionEnv({ ...BASE, ...DB, LEADS_NOTIFY_EMAIL: 'a@b.com' }).errors.join()).toMatch(/RESEND_API_KEY is missing/)
  })

  it('does not count the database channel when DEFAULT_WEBSITE_ID is not a uuid', () => {
    expect(checkProductionEnv({ ...BASE, ...DB, DEFAULT_WEBSITE_ID: 'main' }).errors.join()).toMatch(/No lead channel/)
  })

  it('names the missing database piece without printing values', () => {
    const quoted = checkProductionEnv({ ...BASE, ...DB, DEFAULT_WEBSITE_ID: '"00000000-0000-4000-8000-000000000003"' }).errors.join()
    expect(quoted).toMatch(/DEFAULT_WEBSITE_ID \(set but not a bare uuid: 38 chars/)
    expect(quoted).not.toMatch(/0000-4000/)
    const noService = checkProductionEnv({ ...BASE, ...DB, SUPABASE_SERVICE_ROLE_KEY: '' }).errors.join()
    expect(noService).toMatch(/SUPABASE_SERVICE_ROLE_KEY \(missing\)/)
    expect(noService).not.toMatch(/DEFAULT_WEBSITE_ID \((missing|set)/)
  })

  it('points out a Resend key without LEADS_NOTIFY_EMAIL', () => {
    expect(checkProductionEnv({ ...BASE, RESEND_API_KEY: 're_x' }).errors.join()).toMatch(/LEADS_NOTIFY_EMAIL is missing/)
  })

  it('requires APP_URL and only warns for a missing newsletter webhook', () => {
    const result = checkProductionEnv({ ...DB })
    expect(result.errors.join()).toMatch(/APP_URL/)
    expect(result.warnings.join()).toMatch(/NEWSLETTER_WEBHOOK_URL/)
  })

  it('accepts the sales email as the newsletter channel when no webhook is set', () => {
    const result = checkProductionEnv({ ...DB, APP_URL: 'https://minhviettravel.com', RESEND_API_KEY: 're_x', LEADS_NOTIFY_EMAIL: 'a@b.vn' })
    expect(result.warnings.join()).not.toMatch(/newsletter/i)
  })
})

describe('assertProductionEnv', () => {
  it('throws only for a production deploy', () => {
    expect(() => assertProductionEnv({ VERCEL_ENV: 'production' })).toThrow(/Production build blocked/)
    expect(() => assertProductionEnv({ VERCEL_ENV: 'preview' })).not.toThrow()
    expect(() => assertProductionEnv({})).not.toThrow()
  })
})
