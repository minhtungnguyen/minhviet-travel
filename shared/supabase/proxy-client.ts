import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/shared/supabase/database.types'
import { getPublicEnv } from '@/shared/env'
import { getMfaMode, hasVerifiedFactor, needsTwoFactorCode, readAuthLevel } from '@/shared/auth/mfa'

/**
 * Refreshes the Supabase session cookie on every navigation, called from
 * `proxy.ts` (Next.js 16's renamed `middleware.ts` convention) per
 * `@supabase/ssr`'s documented pattern — without this,
 * `getServerSupabaseClient()` in a Server Component can read a stale/
 * expired session (Server Components can't write cookies themselves).
 *
 * Also returns the resolved user (or `null`) so `proxy.ts` can gate
 * `/admin/**` without creating a second Supabase client — `getUser()` is
 * already called here to refresh the token, no need to call it twice.
 */
export async function updateSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  let env: ReturnType<typeof getPublicEnv>
  try {
    env = getPublicEnv()
  } catch (error) {
    // No Supabase env (e.g. a Vercel preview without Preview variables):
    // public pages still render from their code fallbacks instead of every
    // route returning 500. `user: null` keeps /admin closed (proxy.ts
    // redirects it to /login).
    console.error('[proxy] Supabase env missing, serving without a session:', error instanceof Error ? error.message : error)
    return { response, user: null, needsCode: false }
  }

  const supabase = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  // Touches the session so an expired token is refreshed before any
  // downstream Server Component/Route Handler reads it.
  const { data } = await supabase.auth.getUser()

  let needsCode = false
  if (hasVerifiedFactor(data.user)) {
    const { data: current } = await supabase.auth.getSession()
    needsCode = needsTwoFactorCode({ mode: getMfaMode(), level: readAuthLevel(current.session?.access_token), enrolled: true })
  }

  return { response, user: data.user, needsCode }
}
