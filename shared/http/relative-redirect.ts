/**
 * Redirect to a path on *this* site with a relative `Location` header.
 *
 * Why not `NextResponse.redirect(new URL(path, request.nextUrl.origin))`:
 * when the app runs with `next start` behind nginx (BKNS VPS), Next.js
 * builds `request.nextUrl.origin` from the address it listens on
 * (`localhost:3000`), not from the public domain, so the person was sent
 * to `https://localhost:3000/...` ("localhost đã từ chối kết nối").
 * A relative `Location` is resolved by the browser against the address
 * it actually opened (minhviettravel.com or www.), so it is always right
 * and keeps the session cookies on the same host. `path` must already be
 * a safe same-site path (run it through `safeRedirectPath` first).
 * Cookies set through `next/headers` (Supabase session) are still added.
 */
export function relativeRedirect(path: string, status: 302 | 303 | 307 = 307): Response {
  const safe = path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : '/'
  return new Response(null, { status, headers: { Location: safe, 'Cache-Control': 'no-store' } })
}
