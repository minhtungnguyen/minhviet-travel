/**
 * Links that open each social network's own "share this link" page.
 * No SDK, no tracking script, no Official Account id: plain links, so they
 * work on every browser (Windows/Edge included, where the system share
 * sheet only lists apps installed on the PC and never Zalo).
 *
 * Checked 12/2026. If a network changes its URL, fix it here only.
 */

export type ShareTargetId = 'facebook' | 'messenger' | 'telegram' | 'whatsapp' | 'x' | 'linkedin' | 'email'

export type ShareInput = { url: string; title: string; text?: string }

/**
 * Zalo has no working "share this link" web address any more: its share
 * page host button-share.zalo.me stopped resolving in December 2026
 * (DNS NXDOMAIN, checked 10/12/2026), and Zalo's own share button still
 * points there. So the Zalo tile never opens a zalo.me page:
 * - `native`: phone with the system share sheet, which lists the Zalo app
 *   itself. The link is also copied.
 * - `guide`: computer, or a phone without the sheet (e.g. inside the
 *   Zalo/Facebook in-app browser): copy the link and show how to paste it
 *   in Zalo, with a button that opens Zalo Web on computers.
 */
export type ZaloShareMode = 'native' | 'guide'

export function zaloShareMode({ phone, canNativeShare }: { phone: boolean; canNativeShare: boolean }): ZaloShareMode {
  return phone && canNativeShare ? 'native' : 'guide'
}

/** Zalo Web: where a computer visitor pastes the copied link. */
export const ZALO_WEB_URL = 'https://chat.zalo.me/'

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
