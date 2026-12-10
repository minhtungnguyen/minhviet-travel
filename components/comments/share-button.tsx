'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, ExternalLink, Mail, MoreHorizontal, Phone, QrCode, Share2, X as CloseIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { contentRefFromUrl, trackEvent } from '@/lib/analytics/events'
import { ZALO_WEB_URL, messengerShareUrl, shareMessage, shareSheetText, shareUrl, zaloShareMode } from '@/lib/share/share-targets'

/** Texts of the button and share panel (Admin → Nội dung trang → "Bình luận & Chia sẻ" → Nút Chia sẻ). */
export type ShareLabels = {
  buttonLabel: string
  menuTitle: string
  copyLabel: string
  copiedMessage: string
  /** Shown after Zalo/Facebook/Messenger: title + summary + link are on the clipboard. */
  postCopiedHint?: string
  moreAppsLabel?: string
  qrLabel?: string
  qrHint?: string
  closeLabel?: string
  /** Box shown after the Zalo tile on a computer (or a phone without a share sheet). */
  zaloGuideTitle?: string
  zaloGuideDesktop?: string
  zaloGuidePhone?: string
  zaloWebLabel?: string
  /** Shown when the phone's share sheet opens from the Zalo tile. */
  zaloSheetHint?: string
}

type Props = {
  /** Absolute canonical URL of the page. */
  url: string
  title: string
  text?: string
  labels: ShareLabels
  className?: string
  /** `solid` near the title, `soft` at the end of the content. */
  tone?: 'solid' | 'soft'
  /** Kept for callers; the panel is a dialog now, so it no longer depends on the button's edge. */
  align?: 'start' | 'end'
  /** Round icon-only button for cards; the label stays as its accessible name and tooltip. */
  compact?: boolean
}

const FACEBOOK_APP_ID = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || undefined

function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-6 fill-current">
      <path d={d} />
    </svg>
  )
}

const ICONS = {
  facebook: <Svg d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z" />,
  messenger: (
    <Svg d="M12 2C6.4 2 2 6.1 2 11.7c0 2.9 1.2 5.4 3.1 7.2.2.1.3.4.3.6l.1 1.8c0 .6.6.9 1.1.7l2-.9c.2-.1.4-.1.5 0 .9.3 1.9.4 2.9.4 5.6 0 10-4.1 10-9.7S17.6 2 12 2zm5.7 7.2-2.9 4.7c-.5.7-1.5.9-2.2.4l-2.3-1.7a.6.6 0 0 0-.7 0l-3.2 2.4c-.4.3-1-.2-.7-.6l2.9-4.7c.5-.7 1.5-.9 2.2-.4l2.3 1.7c.2.2.5.2.7 0l3.2-2.4c.4-.3 1 .2.7.6z" />
  ),
  telegram: (
    <Svg d="M9.04 15.3l-.38 5.3c.54 0 .78-.23 1.06-.51l2.55-2.44 5.28 3.87c.97.53 1.65.25 1.91-.89l3.46-16.2c.31-1.43-.51-1.99-1.46-1.64L1.15 10.66c-1.39.54-1.37 1.32-.24 1.67l5.2 1.62L18.2 6.37c.57-.38 1.09-.17.66.21z" />
  ),
  x: <Svg d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44z" />,
  linkedin: (
    <Svg d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45z" />
  ),
} satisfies Record<string, ReactNode>

function isPhone() {
  if (typeof navigator === 'undefined') return false
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))
}

async function writeClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    // Old browsers / insecure context: select-and-copy fallback.
    const input = document.createElement('input')
    input.value = value
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    input.remove()
  }
}

/**
 * Nút "Chia sẻ" (brief mục 19, sửa 12/2026). Bấm vào luôn mở bảng chia sẻ
 * của web, trên máy tính lẫn điện thoại: Zalo, Facebook, Messenger,
 * Telegram, WhatsApp, X, LinkedIn, Email, sao chép liên kết và mã QR.
 * Bảng chia sẻ hệ thống (navigator.share) chỉ còn là ô "Ứng dụng khác" khi
 * trình duyệt có, vì trên Windows nó chỉ liệt kê app cài trên máy và không
 * có Zalo. Không tải SDK mạng xã hội nào.
 */
export function ShareButton({ url, title, text, labels, className, tone = 'solid', compact = false }: Props) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  /** GA4 `share` (method = how; content_type/item_id from the page URL, e.g. tour slug). */
  const report = useCallback((method: string) => trackEvent('share', { method, ...contentRefFromUrl(url) }), [url])

  const flashCopied = useCallback(() => {
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2500)
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    trigger.current?.focus()
  }, [])

  return (
    <div className={cn('relative inline-flex', className)}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={compact ? labels.buttonLabel : undefined}
        title={compact ? labels.buttonLabel : undefined}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold transition',
          compact ? 'size-11 shrink-0' : 'px-4 py-2',
          tone === 'solid'
            ? 'bg-white text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/25 hover:bg-mv-journey-blue hover:text-white'
            : 'bg-mv-journey-blue text-white hover:bg-mv-royal',
        )}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
        {!compact && (copied ? labels.copiedMessage : labels.buttonLabel)}
      </button>
      {compact && copied && !open && (
        // Icon-only button: show the confirmation as a small bubble above it.
        <span aria-hidden className="pointer-events-none absolute bottom-full right-0 z-30 mb-2 whitespace-nowrap rounded-full bg-mv-deep-navy px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
          {labels.copiedMessage}
        </span>
      )}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? labels.copiedMessage : ''}
      </span>
      {open && (
        <SharePanel url={url} title={title} text={text} labels={labels} onClose={close} report={report} copied={copied} onCopied={flashCopied} />
      )}
    </div>
  )
}

type Tile = { id: string; label: string; color: string; icon: ReactNode; href?: string; external?: boolean; copyFirst?: boolean; onClick?: () => void }

function SharePanel({
  url,
  title,
  text,
  labels,
  onClose,
  report,
  copied,
  onCopied,
}: {
  url: string
  title: string
  text?: string
  labels: ShareLabels
  onClose: () => void
  report: (method: string) => void
  copied: boolean
  onCopied: () => void
}) {
  const [hint, setHint] = useState('')
  const [zaloGuide, setZaloGuide] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)
  // The panel only mounts after a click, so browser APIs are safe to read here.
  const [phone] = useState(isPhone)
  // Title + 1–2 sentence summary for the share sheet; the link travels as `url`.
  const sheet = { title, text: shareSheetText({ title, text }), url }
  // Title + summary + link, one per line: what goes on the clipboard for apps that keep the post box empty.
  const message = shareMessage({ url, title, text })
  const [canNative] = useState(() => typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(sheet)))
  const closeBtn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  // Dialog basics: lock page scroll, Escape closes, keep Tab inside, focus the close button.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtn.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab' || !panel.current) return
      const items = panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input')
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    if (!showQr || qr) return
    let alive = true
    import('qrcode')
      .then((QR) => QR.toDataURL(url, { width: 320, margin: 1, color: { dark: '#0b2545', light: '#ffffff' } }))
      .then((data) => alive && setQr(data))
      .catch(() => alive && setShowQr(false))
    return () => {
      alive = false
    }
  }, [showQr, qr, url])

  async function copy() {
    await writeClipboard(url)
    onCopied()
    setHint(labels.copiedMessage)
    report('copy_link')
  }

  async function nativeShare() {
    try {
      await navigator.share(sheet)
      report('native_share')
      onClose()
    } catch {
      // Closed the system sheet or it failed: stay on our panel.
    }
  }

  /**
   * Zalo has no web share page any more (see lib/share/share-targets.ts).
   * Phone: the system share sheet, where the Zalo app is listed. Otherwise:
   * copy the link and show how to paste it in Zalo.
   */
  function shareZalo() {
    report('zalo')
    // Start both in the same click: the share sheet and the clipboard both need it.
    const copying = writeClipboard(message).then(onCopied)
    if (zaloShareMode({ phone, canNativeShare: canNative }) === 'native') {
      setZaloGuide(false)
      setHint(labels.zaloSheetHint || 'Chọn Zalo trong bảng chia sẻ. Nếu ô nội dung trong Zalo còn trống, giữ ngón tay vào ô và chọn Dán: tiêu đề, tóm tắt và liên kết đã được sao chép sẵn.')
      // Keep the panel open: back from Zalo, the visitor still sees the paste hint.
      navigator.share(sheet).catch((error: unknown) => {
        // Closed the sheet: nothing to do. Sheet failed: fall back to the paste guide.
        if (!(error instanceof DOMException && error.name === 'AbortError')) setZaloGuide(true)
      })
      return
    }
    void copying
    setHint('')
    setZaloGuide(true)
  }

  const postCopiedHint = labels.postCopiedHint || 'Đã sao chép tiêu đề, tóm tắt và liên kết. Nếu ô nội dung còn trống, bạn dán vào (Ctrl+V, hoặc giữ ngón tay > Dán) rồi đăng.'
  const input = { url, title, text }
  const tiles: Tile[] = [
    { id: 'zalo', label: 'Zalo', color: 'bg-[#0068FF]', icon: <span className="text-[13px] font-black tracking-tight">Zalo</span>, onClick: shareZalo },
    { id: 'facebook', label: 'Facebook', color: 'bg-[#1877F2]', icon: ICONS.facebook, href: shareUrl('facebook', input), external: true, copyFirst: true },
    {
      id: 'messenger',
      label: 'Messenger',
      color: 'bg-gradient-to-br from-[#00B2FF] via-[#7A5CFF] to-[#FF5C87]',
      icon: ICONS.messenger,
      href: messengerShareUrl(url, { mobile: phone, appId: FACEBOOK_APP_ID }),
      external: !phone,
      copyFirst: true,
    },
    { id: 'telegram', label: 'Telegram', color: 'bg-[#229ED9]', icon: ICONS.telegram, href: shareUrl('telegram', input), external: true },
    { id: 'whatsapp', label: 'WhatsApp', color: 'bg-[#25D366]', icon: <Phone className="size-5" aria-hidden />, href: shareUrl('whatsapp', input), external: true },
    { id: 'x', label: 'X (Twitter)', color: 'bg-black', icon: ICONS.x, href: shareUrl('x', input), external: true },
    { id: 'linkedin', label: 'LinkedIn', color: 'bg-[#0A66C2]', icon: ICONS.linkedin, href: shareUrl('linkedin', input), external: true },
    { id: 'email', label: 'Email', color: 'bg-mv-deep-navy', icon: <Mail className="size-5" aria-hidden />, href: shareUrl('email', input) },
  ]
  if (canNative) {
    tiles.push({ id: 'native', label: labels.moreAppsLabel || 'Ứng dụng khác', color: 'bg-slate-500', icon: <MoreHorizontal className="size-6" aria-hidden />, onClick: nativeShare })
  }

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-mv-deep-navy/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mv-share-title"
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-[460px] sm:rounded-3xl sm:p-6"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" aria-hidden />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="mv-share-title" className="font-display text-lg font-extrabold text-mv-deep-navy">
              {labels.menuTitle}
            </h2>
            <p className="mt-0.5 line-clamp-2 text-sm text-mv-slate">{title}</p>
          </div>
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            aria-label={labels.closeLabel || 'Đóng'}
            className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-mv-deep-navy transition hover:bg-slate-200"
          >
            <CloseIcon className="size-5" aria-hidden />
          </button>
        </div>

        <ul className="mt-5 grid grid-cols-4 gap-x-2 gap-y-4">
          {tiles.map((tile) => {
            const body = (
              <>
                <span className={cn('grid size-12 place-items-center rounded-full text-white shadow-sm transition group-hover:scale-105 group-hover:shadow-md', tile.color)}>{tile.icon}</span>
                <span className="text-center text-xs font-semibold leading-tight text-mv-deep-navy">{tile.label}</span>
              </>
            )
            const cls = 'group flex w-full flex-col items-center gap-1.5 rounded-2xl px-1 py-2 outline-none transition hover:bg-mv-ice-blue focus-visible:ring-2 focus-visible:ring-mv-journey-blue'
            return (
              <li key={tile.id}>
                {tile.href ? (
                  <a
                    href={tile.href}
                    target={tile.external ? '_blank' : undefined}
                    rel={tile.external ? 'noopener noreferrer' : undefined}
                    className={cls}
                    onClick={() => {
                      report(tile.id)
                      if (tile.copyFirst) {
                        // Facebook/Messenger never fill the post box from a website: keep title + summary + link on the clipboard.
                        void writeClipboard(message)
                        onCopied()
                        setHint(postCopiedHint)
                      }
                    }}
                  >
                    {body}
                  </a>
                ) : (
                  <button type="button" onClick={tile.onClick} className={cls}>
                    {body}
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-5 flex items-center gap-2 rounded-2xl bg-mv-ice-blue/70 p-1.5 pl-4 ring-1 ring-mv-journey-blue/15">
          <input
            readOnly
            value={url}
            aria-label={labels.copyLabel}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 truncate bg-transparent text-sm text-mv-deep-navy outline-none"
          />
          <button
            type="button"
            onClick={copy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-mv-journey-blue px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-mv-royal"
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? labels.copiedMessage : labels.copyLabel}
          </button>
        </div>

        {zaloGuide && (
          <div role="status" aria-live="polite" className="mt-4 rounded-2xl bg-[#0068FF]/[0.07] p-4 ring-1 ring-[#0068FF]/25">
            <p className="flex items-center gap-2 font-semibold text-mv-deep-navy">
              <Check className="size-4 text-emerald-600" aria-hidden />
              {labels.zaloGuideTitle || 'Đã sao chép nội dung để gửi qua Zalo'}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-mv-slate">
              {phone
                ? labels.zaloGuidePhone || 'Mở ứng dụng Zalo, chọn người hoặc nhóm muốn gửi, giữ ngón tay vào ô nhập tin nhắn, chọn Dán rồi bấm Gửi.'
                : labels.zaloGuideDesktop || 'Mở Zalo trên máy tính hoặc Zalo Web, chọn người hoặc nhóm muốn gửi, bấm vào ô nhập tin nhắn, nhấn Ctrl+V (trên Mac là Cmd+V) rồi Enter.'}
            </p>
            <p className="mt-3 max-h-36 overflow-y-auto whitespace-pre-line break-words rounded-xl bg-white p-3 text-sm leading-relaxed text-mv-deep-navy ring-1 ring-slate-200">{message}</p>
            {!phone && (
              <a
                href={ZALO_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => report('zalo_web')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0068FF] px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0054cc]"
              >
                {labels.zaloWebLabel || 'Mở Zalo Web'}
                <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
          </div>
        )}

        <p role="status" aria-live="polite" className={cn('mt-2 min-h-5 text-sm font-medium text-emerald-700', !hint && 'invisible')}>
          {hint}
        </p>

        <div className="mt-1 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => {
              setShowQr((v) => !v)
              if (!showQr) report('qr_code')
            }}
            aria-expanded={showQr}
            className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-mv-journey-blue hover:bg-mv-ice-blue"
          >
            <QrCode className="size-5" aria-hidden />
            {labels.qrLabel || 'Mã QR'}
          </button>
          {showQr && (
            <div className="mt-2 flex items-center gap-4 rounded-2xl bg-slate-50 p-3">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element -- data URL made in the browser
                <img src={qr} alt={`Mã QR: ${title}`} width={128} height={128} className="size-32 rounded-lg bg-white p-1 ring-1 ring-slate-200" />
              ) : (
                <div className="size-32 animate-pulse rounded-lg bg-slate-200" aria-hidden />
              )}
              <p className="text-sm text-mv-slate">{labels.qrHint || 'Quét bằng camera điện thoại hoặc Zalo để mở trang này.'}</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
