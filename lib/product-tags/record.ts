import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { productRefFromPath } from './product-ref'
import { hasStaffSessionCookie, isBotUserAgent, visitorHash, vnToday } from './visitor'

export type EngagementKind = 'view' | 'interest'

type RequestFacts = { ip: string | null; userAgent: string | null; cookieNames: string[] }

/**
 * Count one view / one "quan tâm" for the product behind `pagePath`, at most
 * once per visitor per day. Skips bots, logged-in staff and non-product
 * pages. Never throws: a lost count is not worth an error for a visitor.
 */
export async function recordProductEngagement(kind: EngagementKind, pagePath: string | null | undefined, facts: RequestFacts): Promise<boolean> {
  try {
    const ref = productRefFromPath(pagePath)
    if (!ref) return false
    if (isBotUserAgent(facts.userAgent) || hasStaffSessionCookie(facts.cookieNames)) return false
    const db = getLeadDatabaseEnv()
    if (!db) return false
    const salt = process.env.COMMENT_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'mv'
    const hash = visitorHash(facts.ip, facts.userAgent ?? '', vnToday(), salt)
    const admin = getAdminSupabaseClient() as unknown as SupabaseClient
    const { data, error } = await admin.rpc('record_product_engagement', {
      p_website_id: db.websiteId,
      p_product_type: ref.type,
      p_product_key: ref.key,
      p_kind: kind,
      p_visitor_hash: hash,
    })
    if (error) {
      // 42883/PGRST202 = migration 0070 not applied yet: stay quiet.
      if (error.code !== '42883' && error.code !== 'PGRST202') console.warn('[product-engagement] count failed', error.code)
      return false
    }
    return data === true
  } catch {
    return false
  }
}

/** Cookie names + IP + UA from a Next.js request's headers. */
export function requestFacts(headers: { get(name: string): string | null }, ip: string | null): RequestFacts {
  const cookie = headers.get('cookie') ?? ''
  const cookieNames = cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim())
    .filter((n): n is string => Boolean(n))
  return { ip, userAgent: headers.get('user-agent'), cookieNames }
}
