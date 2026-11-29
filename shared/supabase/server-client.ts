import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/shared/supabase/database.types'
import { getPublicEnv } from '@/shared/env'

/**
 * Session-bound Supabase client for Server Components and Route Handlers —
 * every ordinary authenticated operation goes through this, not the admin
 * client (docs/security/security-model.md: "prefer user-session + RLS").
 * `import 'server-only'` fails the build if a client component ever
 * imports this file.
 *
 * Async because `next/headers#cookies()` is async as of Next.js 15+; every
 * caller in this codebase awaits it (see each module's application-layer usage).
 */
export async function getServerSupabaseClient() {
  // `cookies()` must come first: during `next build` it is what marks the
  // calling route as dynamic (so it is never prerendered). Reading env
  // first threw "Missing Supabase env" while prerendering /admin and
  // failed the whole build whenever NEXT_PUBLIC_SUPABASE_* was unset.
  const cookieStore = await cookies()
  const env = getPublicEnv()

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component render — safe to ignore because
          // middleware.ts refreshes the session on every navigation.
        }
      },
    },
  })
}
