'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Phone, ChevronDown, ChevronRight, Search, Menu, X, Building2, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/mv/logo'
import { MVButton } from '@/components/mv/mv-button'
import { LanguageSwitcher } from '@/components/site/language-switcher'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { useSiteMenu } from '@/components/site/site-menu-provider'
import type { SiteMenuItem } from '@/lib/site-menu/site-menu'
import { BUSINESS_ACCOUNT_PATH } from '@/lib/business-account/paths'

/**
 * Header menu content (labels, links, columns, highlight) comes from
 * Admin → Nội dung trang → "Menu đầu trang" via `useSiteMenu()`; see
 * lib/site-menu/site-menu.ts for the default structure.
 *
 * A group entry is a disclosure button, not a link, so it works the same
 * with mouse (hover or click), keyboard (Enter/Space, Esc to close) and
 * touch. Its `href` is the "Xem tất cả" link inside the panel.
 */

const pathOf = (href: string) => href.split(/[?#]/)[0] || '/'
const isHashLink = (href: string) => href.includes('#')

/** True when the visitor is on a page this item (or one of its links) points to. */
function itemMatches(item: SiteMenuItem, pathname: string, ctaPath: string): boolean {
  const hrefs = item.columns.length > 0 ? item.columns.flatMap((c) => c.links.map((l) => l.href)) : [item.href]
  return hrefs.some((h) => {
    if (h.startsWith('http') || (isHashLink(h) && pathOf(h) === '/')) return false
    const p = pathOf(h)
    if (p === '/' || p === ctaPath) return false
    return pathname === p || pathname.startsWith(`${p}/`)
  })
}

/**
 * 3-level header — Utility (hotline / service keywords / language,
 * account) → Brand (centered logo) → Main nav. Once the visitor scrolls,
 * computers keep only the nav row (with a small logo) and phones a smaller
 * logo, so the header stops covering the tours. At the top of the page: `sections/hero-section.tsx` clears this fixed header with a
 * hardcoded `lg:pt-[13rem]` (see CHANGELOG_UI_01.md).
 */
export function SiteHeader() {
  const { hotline, supportHours, zaloChatUrl } = useSiteInfo()
  const menu = useSiteMenu()
  const accountLabel = menu.utility.accountLinkLabel || 'Tài khoản doanh nghiệp'
  const pathname = usePathname() ?? '/'
  const ctaPath = pathOf(menu.cta.href)
  const items = menu.main.items

  const [scrolled, setScrolled] = useState(false)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const openedBy = useRef<'hover' | 'click' | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileGroup, setMobileGroup] = useState<number | null>(null)

  const navRef = useRef<HTMLDivElement>(null)
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([])
  const hamburgerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const baseId = useId()
  const panelId = (i: number) => `${baseId}-panel-${i}`
  const drawerId = `${baseId}-drawer`

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Any navigation closes every menu (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpenIndex(null)
    setMobileOpen(false)
  }

  const closeMobile = useCallback(() => {
    setMobileOpen(false)
    hamburgerRef.current?.focus()
  }, [])

  // Phone drawer: lock page scroll, focus inside, Esc closes, Tab stays inside.
  useEffect(() => {
    if (!mobileOpen) return
    document.body.style.overflow = 'hidden'
    const drawer = drawerRef.current
    drawer?.querySelector<HTMLElement>('button, a')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeMobile()
        return
      }
      if (e.key !== 'Tab' || !drawer) return
      const focusables = Array.from(drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [mobileOpen, closeMobile])

  const onTriggerClick = (i: number) => {
    if (openIndex === i && openedBy.current === 'click') {
      setOpenIndex(null)
      openedBy.current = null
      return
    }
    openedBy.current = 'click'
    setOpenIndex(i)
  }

  const onNavKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && openIndex !== null) {
      e.preventDefault()
      triggerRefs.current[openIndex]?.focus()
      setOpenIndex(null)
    }
  }

  const onNavBlur = (e: React.FocusEvent) => {
    if (!navRef.current?.contains(e.relatedTarget as Node | null)) setOpenIndex(null)
  }

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 bg-background/95 backdrop-blur-lg transition-shadow duration-300',
        scrolled ? 'shadow-[0_10px_40px_-18px_rgba(20,40,80,0.35)]' : 'shadow-sm',
      )}
    >
      {/* Level 1 — Utility bar (desktop). Hotline left, service keywords
          centered, language + account right. Về chúng tôi / Tin tức /
          Tư vấn moved into the main menu so nothing is listed twice. */}
      <div className={cn('hidden border-b border-border bg-secondary/60', !scrolled && 'lg:block')}>
        <div className="container-mv grid h-10 grid-cols-[auto_1fr_auto] items-center gap-2 text-[12px] text-muted-foreground xl:gap-4">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Phone className="size-3.5 text-accent" aria-hidden />
            <span>Hotline {supportHours}</span>
            <a href={`tel:${hotline.tel}`} className="font-bold text-primary hover:underline">
              {hotline.display}
            </a>
          </div>

          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap xl:gap-2" aria-hidden>
            {menu.utility.taglines.length > 0 && <span className="h-px w-4 shrink-0 bg-mv-journey-blue/35 xl:w-6" />}
            {menu.utility.taglines.map((t, i) => (
              <span key={`${t}-${i}`} className="flex items-center gap-1.5 xl:gap-2">
                {i > 0 && <span className="size-1 shrink-0 rotate-45 bg-mv-journey-blue/60" />}
                <span className="text-[9.5px] font-semibold uppercase tracking-wide text-mv-deep-navy xl:text-[10px]">{t}</span>
              </span>
            ))}
            {menu.utility.taglines.length > 0 && <span className="h-px w-4 shrink-0 bg-mv-journey-blue/35 xl:w-6" />}
          </div>

          <div className="flex items-center gap-3 whitespace-nowrap xl:gap-5">
            <LanguageSwitcher />
            {menu.utility.showAccountLinks && (
              <>
                <span className="h-3.5 w-px bg-border" />
                <Link href={BUSINESS_ACCOUNT_PATH} className="inline-flex items-center gap-1.5 font-semibold text-mv-journey-blue transition-colors hover:text-mv-sky-cyan">
                  <Building2 className="size-3.5" aria-hidden />
                  {accountLabel}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Level 2 — Brand: centered logo only (the PNG carries the tagline). */}
      <div className={cn('border-b border-border', scrolled && 'lg:hidden')}>
        <div className="container-mv flex items-center justify-center py-1">
          <Link href="/" aria-label="Minh Việt Travel — Trang chủ">
            <Logo height={scrolled ? 52 : 90} />
          </Link>
        </div>
      </div>

      {/* Level 3 — Main navigation (desktop) */}
      <div
        ref={navRef}
        className="hidden lg:block"
        onMouseLeave={() => {
          if (openedBy.current === 'hover') setOpenIndex(null)
        }}
        onKeyDown={onNavKeyDown}
        onBlur={onNavBlur}
      >
        <div className="container-mv flex items-center justify-between gap-4">
          {scrolled && (
            <Link href="/" aria-label="Minh Việt Travel — Trang chủ" className="shrink-0 py-1">
              <Logo height={38} />
            </Link>
          )}
          <nav aria-label="Menu chính" className={cn(scrolled && 'lg:mr-auto')}>
            <ul className="flex items-center">
              {items.map((item, i) => {
                const isGroup = item.columns.length > 0
                const isOpen = openIndex === i
                const active = itemMatches(item, pathname, ctaPath)
                const tone = item.highlight
                  ? isOpen
                    ? 'text-mv-offer-red/80'
                    : 'text-mv-offer-red hover:text-mv-offer-red/80'
                  : isOpen || active
                    ? 'text-mv-journey-blue'
                    : 'text-foreground/80 hover:text-mv-journey-blue'
                const base = cn(
                  'relative flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-2.5 text-[12px] font-semibold uppercase tracking-normal transition-colors outline-none focus-visible:ring-2 focus-visible:ring-mv-journey-blue/60 xl:px-3.5 xl:text-[12.5px] xl:tracking-wide',
                  tone,
                )
                return (
                  <li
                    key={`${item.label}-${i}`}
                    onMouseEnter={() => {
                      if (isGroup) {
                        if (openIndex !== i) openedBy.current = 'hover'
                        setOpenIndex(i)
                      } else if (openedBy.current !== 'click') {
                        setOpenIndex(null)
                      }
                    }}
                  >
                    {isGroup ? (
                      <button
                        ref={(el) => {
                          triggerRefs.current[i] = el
                        }}
                        type="button"
                        className={base}
                        aria-expanded={isOpen}
                        aria-controls={panelId(i)}
                        onClick={() => onTriggerClick(i)}
                      >
                        {item.label}
                        <ChevronDown className={cn('size-3.5 transition-transform', isOpen && 'rotate-180')} aria-hidden />
                        {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded bg-current" aria-hidden />}
                      </button>
                    ) : (
                      <Link href={item.href} className={base} aria-current={active ? 'page' : undefined}>
                        {item.label}
                        {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded bg-current" aria-hidden />}
                      </Link>
                    )}
                    {/* Panel sits right after its button in DOM order so Tab
                        moves straight into its links; positioned against the
                        fixed <header>, full width under the bar. */}
                    {isGroup && (
                      <div
                        id={panelId(i)}
                        hidden={!isOpen}
                        className="absolute inset-x-0 top-full border-t border-primary/15 bg-background shadow-2xl"
                      >
                        <div className="container-mv py-8">
                          <div
                            className={cn(
                              'grid gap-10',
                              item.columns.length >= 4
                                ? 'grid-cols-4'
                                : item.columns.length === 3
                                  ? 'grid-cols-3'
                                  : 'grid-cols-2 xl:grid-cols-3',
                            )}
                          >
                            {item.columns.map((col, ci) => (
                              <div key={`${col.heading}-${ci}`}>
                                {col.heading && (
                                  <p className="mb-4 font-display text-sm font-semibold uppercase tracking-wider text-primary">
                                    {col.heading}
                                  </p>
                                )}
                                <ul className="space-y-1">
                                  {col.links.map((link, li) => (
                                    <li key={`${link.label}-${li}`}>
                                      <Link
                                        href={link.href}
                                        className="group -mx-2 block rounded-md px-2 py-1.5 outline-none transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-mv-journey-blue/60"
                                        onClick={() => setOpenIndex(null)}
                                      >
                                        <span className="text-sm font-medium text-foreground transition-colors group-hover:text-mv-journey-blue">
                                          {link.label}
                                        </span>
                                        {link.desc && <span className="block text-xs text-muted-foreground">{link.desc}</span>}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                          {item.viewAllLabel && (
                            <div className="mt-6 border-t border-border pt-4">
                              <Link
                                href={item.href}
                                className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-mv-journey-blue outline-none hover:underline focus-visible:ring-2 focus-visible:ring-mv-journey-blue/60"
                                onClick={() => setOpenIndex(null)}
                              >
                                {item.viewAllLabel}
                                <ArrowRight className="size-4" aria-hidden />
                              </Link>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/tours"
              className={cn(
                'grid size-9 place-items-center rounded-lg text-foreground/80 outline-none transition-colors hover:text-mv-journey-blue focus-visible:ring-2 focus-visible:ring-mv-journey-blue/60',
                // Small laptops: the logo now shares this row, so the menu needs the room.
                scrolled && 'lg:hidden xl:grid',
              )}
              aria-label="Xem danh sách tour"
            >
              <Search className="size-5" aria-hidden />
            </Link>
            <Link
              href={menu.cta.href}
              aria-current={pathname === ctaPath ? 'page' : undefined}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-mv-journey-blue px-4 text-[12px] font-semibold uppercase tracking-wide text-white outline-none transition-colors hover:bg-mv-deep-navy focus-visible:ring-2 focus-visible:ring-mv-journey-blue/60 focus-visible:ring-offset-2"
            >
              <Phone className="size-3.5" aria-hidden />
              {menu.cta.label}
            </Link>
          </div>
        </div>
      </div>

      {/* Phone/tablet menu button — sits in the brand row */}
      <button
        ref={hamburgerRef}
        type="button"
        className="absolute right-4 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-foreground lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Mở menu"
        aria-expanded={mobileOpen}
        aria-controls={drawerId}
      >
        <Menu className="size-6" aria-hidden />
      </button>

      {/* Phone drawer — both layers are their own top-level `fixed` element so
          the panel height never depends on an ancestor's box. */}
      {mobileOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm lg:hidden" onClick={closeMobile} aria-hidden />
          <div
            ref={drawerRef}
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-y-0 right-0 z-50 flex h-dvh w-[88%] max-w-sm flex-col bg-background shadow-2xl lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <Logo height={38} />
              <button
                type="button"
                className="grid size-11 place-items-center rounded-lg text-foreground"
                onClick={closeMobile}
                aria-label="Đóng menu"
              >
                <X className="size-6" aria-hidden />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain">
              <nav aria-label="Menu chính" className="px-3 py-3">
                <ul className="space-y-0.5">
                  {items.map((item, i) => {
                    const isGroup = item.columns.length > 0
                    const expanded = mobileGroup === i
                    const active = itemMatches(item, pathname, ctaPath)
                    const tone = item.highlight ? 'text-mv-offer-red' : active ? 'text-mv-journey-blue' : 'text-foreground'
                    return (
                      <li key={`${item.label}-${i}`}>
                        {isGroup ? (
                          <>
                            <button
                              type="button"
                              className={cn(
                                'flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left text-base font-semibold transition-colors hover:bg-secondary',
                                tone,
                              )}
                              aria-expanded={expanded}
                              aria-controls={`${drawerId}-g${i}`}
                              onClick={() => setMobileGroup(expanded ? null : i)}
                            >
                              {item.label}
                              <ChevronDown
                                className={cn('size-5 text-muted-foreground transition-transform', expanded && 'rotate-180')}
                                aria-hidden
                              />
                            </button>
                            <div
                              id={`${drawerId}-g${i}`}
                              hidden={!expanded}
                              className="mb-2 ml-3 border-l-2 border-mv-journey-blue/20 pl-3"
                            >
                              {item.columns.map((col, ci) => (
                                <div key={`${col.heading}-${ci}`} className="pt-2">
                                  {col.heading && item.columns.length > 1 && (
                                    <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      {col.heading}
                                    </p>
                                  )}
                                  <ul>
                                    {col.links.map((link, li) => (
                                      <li key={`${link.label}-${li}`}>
                                        <Link
                                          href={link.href}
                                          className="flex min-h-11 items-center rounded-md px-2 text-[15px] text-foreground hover:bg-secondary"
                                          onClick={() => setMobileOpen(false)}
                                        >
                                          {link.label}
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                              {item.viewAllLabel && (
                                <Link
                                  href={item.href}
                                  className="mt-1 flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-mv-journey-blue hover:bg-secondary"
                                  onClick={() => setMobileOpen(false)}
                                >
                                  {item.viewAllLabel}
                                  <ChevronRight className="size-4" aria-hidden />
                                </Link>
                              )}
                            </div>
                          </>
                        ) : (
                          <Link
                            href={item.href}
                            className={cn(
                              'flex min-h-12 items-center rounded-lg px-3 text-base font-semibold transition-colors hover:bg-secondary',
                              tone,
                            )}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => setMobileOpen(false)}
                          >
                            {item.label}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </nav>

              <div className="space-y-3 border-t border-border p-4">
                <MVButton href={menu.cta.href} variant="accent" size="md" className="w-full">
                  {menu.cta.label}
                </MVButton>
                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={`tel:${hotline.tel}`}
                    className="flex h-11 items-center justify-center gap-2 rounded-sm border border-border text-sm font-semibold text-primary"
                    data-contact="phone"
                  >
                    <Phone className="size-4" aria-hidden />
                    {hotline.display}
                  </a>
                  <a
                    href={zaloChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 items-center justify-center rounded-sm bg-[#0068FF] text-sm font-bold text-white"
                    data-contact="zalo"
                  >
                    Chat Zalo
                  </a>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border px-5 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ngôn ngữ</span>
                <LanguageSwitcher />
              </div>
              {menu.utility.showAccountLinks && (
                <div className="border-t border-border px-4 py-3">
                  <MVButton href={BUSINESS_ACCOUNT_PATH} variant="outline" size="md" className="w-full">
                    <Building2 className="size-4" />
                    {accountLabel}
                  </MVButton>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  )
}
