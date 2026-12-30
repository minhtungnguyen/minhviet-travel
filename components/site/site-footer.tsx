'use client'

import Link from 'next/link'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { cn } from '@/lib/utils'
import { Clock, Phone, Mail, MapPin, Globe } from 'lucide-react'
import { Logo } from '@/components/mv/logo'
import { FacebookIcon, YoutubeIcon, LinkedinIcon } from '@/components/mv/social-icons'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { ConnectChannels } from '@/components/site/connect-channels'
import { NewsletterForm } from '@/components/homepage/newsletter-form'
import { useSiteFooter } from '@/components/site/site-footer-provider'
import { ConsentSettingsLink } from '@/components/consent/consent-provider'
import { stackFooterColumns, visibleFooterColumns } from '@/lib/site-footer/site-footer'

export function SiteFooter() {
  const info = useSiteInfo()
  const footer = useSiteFooter()
  const footerStacks = stackFooterColumns(visibleFooterColumns(footer.columns, new Set(footer.hiddenPaths)))
  const socials = [
    { Icon: FacebookIcon, label: 'Facebook Minh Việt Travel', href: info.facebookUrl },
    { Icon: YoutubeIcon, label: 'YouTube Minh Việt Travel', href: info.youtubeUrl },
    { Icon: LinkedinIcon, label: 'LinkedIn Minh Việt Travel', href: info.linkedinUrl },
  ].filter((s) => s.href)
  return (
    <footer>
      {/* Newsletter band — Sprint UI-02: deliberately its own light Mist
          Blue layer, not a continuation of Consultation's dark gradient
          above it or the Deep Navy footer below — the fix for "form,
          newsletter và footer nối thành một khối tối quá dài". Still
          inside the single <footer> landmark (no change to document
          structure/SEO), just visually a distinct band. */}
      <div className="border-y border-mv-border-soft bg-mv-mist-blue">
        <div className="container-mv flex flex-col items-center justify-between gap-6 py-10 lg:flex-row">
          <div className="text-center lg:text-left">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy">
              {footer.newsletter.title}
            </h2>
            <p className="mt-1.5 text-sm text-mv-slate">{footer.newsletter.description}</p>
          </div>
          <NewsletterForm />
        </div>
      </div>

      {/* Main footer */}
      <div className="bg-mv-royal-deep text-white">
        <div className="container-mv py-14">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_3fr_1.4fr]">
          {/* Brand */}
          <div>
            <Logo height={44} onDark />
            <p className="mt-5 max-w-xs text-pretty text-sm leading-relaxed text-white/80">
              {info.legalName}. {footer.brand.tagline}
            </p>
            {(info.company.headOfficeAddress || info.company.taxCode) && (
              <dl className="mt-3 max-w-xs space-y-1 text-xs leading-relaxed text-white/70">
                {info.company.headOfficeAddress && (
                  <div>
                    <dt className="inline">{footer.brand.headOfficeLabel}: </dt>
                    <dd className="inline">{info.company.headOfficeAddress}</dd>
                  </div>
                )}
                {info.company.taxCode && (
                  <div>
                    <dt className="inline">{footer.brand.taxCodeLabel}: </dt>
                    <dd className="inline">{info.company.taxCode}</dd>
                  </div>
                )}
              </dl>
            )}
            <div className="mt-6 flex gap-3">
              {socials.map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid size-10 place-items-center rounded-xl bg-white/10 text-white transition-colors duration-mv-fast hover:bg-mv-sky-cyan hover:text-white"
                >
                  <Icon className="size-4.5" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns (Admin → Nội dung trang → Chân trang). Two per
              row on phones so the footer is not one long list. */}
          <div className={cn('grid grid-cols-2 gap-x-6 gap-y-9', footerStacks.length >= 3 && 'sm:grid-cols-3', footerStacks.length >= 4 && 'sm:grid-cols-4')}>
          {footerStacks.map((stack) => (
            <div key={stack[0].heading} className="space-y-8">
              {stack.map((col) => (
                <div key={col.heading}>
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-mv-sky-cyan">
                    {col.heading}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {col.links.map((link) => (
                      <li key={`${link.label}-${link.href}`}>
                        <Link
                          href={link.href}
                          className="text-sm text-white/80 transition-colors duration-mv-fast hover:text-mv-sky-cyan"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-mv-sky-cyan">
              {footer.contact.heading}
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/85">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-mv-sky-cyan" />
                <span>
                  {info.company.headOfficeAddress && (
                    <span className="block text-xs text-white/60">{footer.brand.officeLabel}</span>
                  )}
                  {info.address}
                </span>
              </li>
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Phone className="size-4 shrink-0 text-mv-sky-cyan" />
                <a href={`tel:${info.hotline.tel}`} className="whitespace-nowrap font-semibold text-white hover:text-mv-sky-cyan">
                  {info.hotline.display}
                </a>
                {info.landline && (
                  <>
                    <span className="text-white/65">·</span>
                    <a href={`tel:${info.landline.tel}`} className="whitespace-nowrap font-semibold text-white hover:text-mv-sky-cyan">
                      {info.landline.display}
                    </a>
                  </>
                )}
              </li>
              {info.officeHours && (
                <li className="flex items-start gap-3">
                  <Clock className="mt-0.5 size-4 shrink-0 text-mv-sky-cyan" />
                  <span>{info.officeHours}</span>
                </li>
              )}
              <li className="flex items-center gap-3">
                <Mail className="size-4 shrink-0 text-mv-sky-cyan" />
                <a href={`mailto:${info.email}`} className="hover:text-mv-sky-cyan">
                  {info.email}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Globe className="size-4 shrink-0 text-mv-sky-cyan" /> {info.websiteDisplay}
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Official channels: QR on desktop, tap buttons on mobile */}
      <div className="border-t border-white/10">
        <div className="container-mv py-10">
          <h3 className="mb-5 font-display text-sm font-semibold uppercase tracking-wide text-mv-sky-cyan">
            {footer.contact.channelsHeading}
          </h3>
          <ConnectChannels tone="dark" />
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        <div className="container-mv flex flex-col items-center justify-between gap-2 py-6 text-xs text-white/65 sm:flex-row">
          <p>© {new Date().getFullYear()} {footer.bottom.copyright}</p>
          {/^https:\/\//.test(footer.bctBadge.href) && /^(https:\/\/|\/)/.test(footer.bctBadge.image) && (
            <a href={footer.bctBadge.href} target="_blank" rel="noopener noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh do Bộ Công Thương cấp, giữ nguyên tỉ lệ */}
              <img src={optimizedSrc(footer.bctBadge.image, 640)} alt={footer.bctBadge.alt} className="h-11 w-auto" loading="lazy" />
            </a>
          )}
          {footer.bottom.note && <p>{footer.bottom.note}</p>}
          <ConsentSettingsLink className="underline-offset-2 hover:text-white hover:underline" />
        </div>
      </div>
      </div>
    </footer>
  )
}
