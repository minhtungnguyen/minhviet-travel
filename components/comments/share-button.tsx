'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Link2, Mail, Share2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { contentRefFromUrl, trackEvent } from '@/lib/analytics/events'

export type ShareLabels = { buttonLabel: string; menuTitle: string; copyLabel: string; copiedMessage: string }

type Props = {
  /** Absolute canonical URL of the page. */
  url: string
  title: string
  text?: string
  labels: ShareLabels
  className?: string
  /** `solid` near the title, `soft` at the end of the content. */
  tone?: 'solid' | 'soft'
  /** Which edge the menu lines up with: `end` when the button sits on the right. */
  align?: 'start' | 'end'
  /** Open the menu above the button (inside cards that clip their overflow). */
  side?: 'bottom' | 'top'
  /** Round icon-only button for cards; the label stays as its accessible name and tooltip. */
  compact?: boolean
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">
      <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z" />
    </svg>
  )
}

/**
 * Brief mục 19. On phones (and browsers with the Web Share API) the button
 * opens the system share sheet, so Zalo, Messenger, Facebook… appear as the
 * phone offers them. Elsewhere it opens a small menu: copy link (with a
 * visible confirmation), Facebook and email. No social SDK is loaded.
 */
export function ShareButton({ url, title, text, labels, className, tone = 'solid', align = 'start', side = 'bottom', compact = false }: Props) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  /** GA4 `share` (method = how; content_type/item_id from the page URL, e.g. tour slug). */
  function report(method: string) {
    trackEvent('share', { method, ...contentRefFromUrl(url) })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Old browsers / insecure context: select-and-copy fallback.
      const input = document.createElement('input')
      input.value = url
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      input.remove()
    }
    setCopied(true)
    setOpen(false)
    report('copy_link')
    window.setTimeout(() => setCopied(false), 2500)
  }

  async function onClick() {
    const data = { title, text, url }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
      try {
        await navigator.share(data)
        report('native_share')
        return
      } catch (error) {
        // The visitor closed the sheet: do nothing. Any other failure: show the menu.
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    setOpen((v) => !v)
  }

  const encoded = encodeURIComponent(url)
  const itemClass = 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-mv-deep-navy hover:bg-mv-ice-blue'

  return (
    <div ref={box} className={cn('relative inline-flex', className)}>
      <button
        type="button"
        onClick={onClick}
        aria-haspopup="menu"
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
      {compact && copied && (
        // Icon-only button: show the confirmation as a small bubble above it.
        <span aria-hidden className={cn('pointer-events-none absolute bottom-full z-30 mb-2 whitespace-nowrap rounded-full bg-mv-deep-navy px-3 py-1.5 text-xs font-semibold text-white shadow-lg', align === 'end' ? 'right-0' : 'left-0')}>
          {labels.copiedMessage}
        </span>
      )}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? labels.copiedMessage : ''}
      </span>
      {open && (
        <div role="menu" aria-label={labels.menuTitle} className={cn('absolute z-30', side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2', align === 'end' ? 'right-0' : 'left-0', 'w-60 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-black/10')}>
          <p className="px-3 pb-1 pt-1.5 text-xs font-semibold uppercase text-muted-foreground">{labels.menuTitle}</p>
          <button type="button" role="menuitem" onClick={copy} className={itemClass}>
            <Link2 className="size-4 text-mv-journey-blue" aria-hidden /> {labels.copyLabel}
          </button>
          <a role="menuitem" href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`} target="_blank" rel="noopener noreferrer" className={itemClass} onClick={() => { setOpen(false); report('facebook') }}>
            <span className="text-[#1877F2]">
              <FacebookMark />
            </span>
            Facebook
          </a>
          <a role="menuitem" href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text ? `${text}\n\n` : ''}${url}`)}`} className={itemClass} onClick={() => { setOpen(false); report('email') }}>
            <Mail className="size-4 text-mv-journey-blue" aria-hidden /> Email
          </a>
        </div>
      )}
    </div>
  )
}
