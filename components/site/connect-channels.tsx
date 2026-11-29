'use client'

import { MessageCircle, Users, BadgeCheck, MapPin, type LucideIcon } from 'lucide-react'
import { FacebookIcon } from '@/components/mv/social-icons'
import { useSiteInfo } from '@/components/site/site-info-provider'
import type { SiteChannelId } from '@/lib/site-info/site-info'
import { cn } from '@/lib/utils'

const ICONS: Record<SiteChannelId, LucideIcon | typeof FacebookIcon> = {
  'zalo-tu-van': MessageCircle,
  'zalo-cong-dong': Users,
  'zalo-oa': BadgeCheck,
  fanpage: FacebookIcon,
  'van-phong': MapPin,
}

/**
 * "Kết nối với Minh Việt": the five official QR channels.
 *
 * A QR only helps someone looking at a bigger screen with a phone in hand,
 * so QR tiles show from `lg` up. Below that, the same channels render as
 * tap buttons that open the link directly (you cannot scan your own screen).
 */
/** Which presses count as a contact (see lib/attribution/contact-click-listener.ts). */
const CONTACT_KIND: Partial<Record<SiteChannelId, string>> = { 'zalo-tu-van': 'zalo', 'van-phong': 'map' }

export function ConnectChannels({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string }) {
  const dark = tone === 'dark'
  const { channels } = useSiteInfo()
  return (
    <div className={className}>
      {/* Desktop: QR tiles */}
      <ul className="hidden gap-4 lg:grid lg:grid-cols-5">
        {channels.map((c) => (
          <li key={c.id}>
            <a
              href={c.href}
              data-contact={CONTACT_KIND[c.id]}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'group flex flex-col items-center gap-2.5 rounded-2xl p-3 text-center transition-colors duration-mv-fast',
                dark ? 'bg-white/5 hover:bg-white/10' : 'border border-mv-border-soft bg-white hover:border-mv-sky-cyan',
              )}
            >
              {c.qr ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed */}
                  <img
                    src={c.qr}
                    alt={`Mã QR ${c.label}: ${c.description}`}
                    width={112}
                    height={112}
                    loading="lazy"
                    className="size-28 rounded-lg bg-white p-1.5"
                  />
                </>
              ) : null}
              <span className={cn('text-sm font-semibold', dark ? 'text-white' : 'text-mv-deep-navy')}>{c.label}</span>
              <span className={cn('text-xs leading-snug', dark ? 'text-white/55' : 'text-mv-slate')}>{c.description}</span>
            </a>
          </li>
        ))}
      </ul>

      {/* Mobile & tablet: tap buttons */}
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:hidden">
        {channels.map((c) => {
          const Icon = ICONS[c.id]
          return (
            <li key={c.id}>
              <a
                href={c.href}
                data-contact={CONTACT_KIND[c.id]}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-mv-fast',
                  dark ? 'bg-white/10 text-white hover:bg-white/15' : 'border border-mv-border-soft bg-white text-mv-deep-navy hover:border-mv-sky-cyan',
                )}
              >
                <Icon className={cn('size-4.5 shrink-0', dark ? 'text-mv-sky-cyan' : 'text-mv-journey-blue')} />
                {c.label}
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
