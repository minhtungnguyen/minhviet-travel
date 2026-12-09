/**
 * Links that open each social network's own "share this link" page.
 * No SDK, no tracking script, no Official Account id: plain links, so they
 * work on every browser (Windows/Edge included, where the system share
 * sheet only lists apps installed on the PC and never Zalo).
 *
 * Checked 12/2026. If a network changes its URL, fix it here only.
 */

export type ShareTargetId = 'zalo' | 'facebook' | 'messenger' | 'telegram' | 'whatsapp' | 'x' | 'linkedin' | 'email'

export type ShareInput = { url: string; title: string; text?: string }

/** UTF-8 safe base64 (Zalo reads its payload as base64 JSON). */
export function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  if (typeof btoa === 'function') return btoa(binary)
  return Buffer.from(binary, 'binary').toString('base64')
}

/**
 * Zalo: the same page the official Zalo share button opens
 * (button-share.zalo.me/share_external, payload = base64 of {"url": …}).
 * The visitor picks a chat or posts to Nhật ký; Zalo reads the title and
 * og:image of the page itself.
 */
export function zaloShareUrl(url: string): string {
  return `https://button-share.zalo.me/share_external?d=${encodeURIComponent(toBase64(JSON.stringify({ url })))}`
}

/**
 * Messenger. On a phone the Messenger app has its own share link. On a
 * computer Facebook only offers a send dialog for sites with a Facebook
 * App ID (NEXT_PUBLIC_FACEBOOK_APP_ID); without one we open messenger.com
 * and the button copies the link first so the visitor can paste it.
 */
export function messengerShareUrl(url: string, opts: { mobile: boolean; appId?: string }): string {
  const u = encodeURIComponent(url)
  if (opts.mobile) return `fb-messenger://share/?link=${u}`
  if (opts.appId) return `https://www.facebook.com/dialog/send?app_id=${encodeURIComponent(opts.appId)}&link=${u}&redirect_uri=${u}`
  return 'https://www.messenger.com/'
}

export function shareUrl(id: Exclude<ShareTargetId, 'messenger'>, { url, title, text }: ShareInput): string {
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)
  switch (id) {
    case 'zalo':
      return zaloShareUrl(url)
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`
    case 'telegram':
      return `https://t.me/share/url?url=${u}&text=${t}`
    case 'whatsapp':
      return `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`
    case 'x':
      return `https://x.com/intent/tweet?url=${u}&text=${t}`
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`
    case 'email':
      return `mailto:?subject=${t}&body=${encodeURIComponent(`${text ? `${text}\n\n` : ''}${url}`)}`
  }
}
