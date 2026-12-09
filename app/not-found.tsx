import type { Metadata } from 'next'
import Link from 'next/link'
import { Home, MessageCircle, Phone } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { getMascotContent } from '@/lib/mascot/get-mascot'
import { fillHotline, telDigits } from '@/lib/mascot/mascot-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'

export const metadata: Metadata = {
  title: 'Không tìm thấy trang | Minh Việt Travel',
  robots: { index: false, follow: true },
}

/**
 * Site-wide 404 (any unknown path or notFound()). Text and image from
 * Admin → Nội dung trang → "Trợ lý Phượng" → Trang không tìm thấy; Zalo and
 * hotline the same as the mascot panel. With "Phượng trong trang" off the
 * page keeps the text and links, without the image.
 */
export default async function NotFound() {
  const [mascot, site] = await Promise.all([getMascotContent(), getSiteInfo()])
  const { notFound, panel, settings } = mascot
  const phoneDisplay = panel.phone || site.hotline.display
  const tel = telDigits(panel.phone) ?? site.hotline.tel
  const zaloHref = panel.zaloHref || site.zaloChatUrl

  return (
    <SiteChrome>
      <section className="bg-gradient-to-b from-sky-50 via-white to-amber-50/60 px-5 pt-32 pb-20 lg:pt-52">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          {settings.showInPages && (
            // eslint-disable-next-line @next/next/no-img-element -- static 512 px WebP, no optimizer (VPS hosting)
            <img
              src={notFound.image.src}
              alt={notFound.image.alt}
              width={256}
              height={256}
              decoding="async"
              fetchPriority="high"
              className="mv-hien size-52 object-contain sm:size-64"
            />
          )}
          <p className="mt-2 font-display text-sm font-bold tracking-widest text-mv-journey-blue">404</p>
          <h1 className="mt-2 text-balance font-display text-2xl font-extrabold text-mv-deep-navy sm:text-4xl">{notFound.title}</h1>
          <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-mv-slate">
            {fillHotline(notFound.message, phoneDisplay)}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-mv-journey-blue px-5 py-3 text-sm font-bold text-white shadow-soft-lg hover:brightness-110"
            >
              <Home className="size-4" aria-hidden />
              {notFound.homeLabel}
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-primary"
            >
              {notFound.contactLabel}
            </Link>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold">
            <a href={zaloHref} target="_blank" rel="noopener noreferrer" data-contact="zalo" className="inline-flex items-center gap-1.5 text-[#0068FF] hover:underline">
              <MessageCircle className="size-4" aria-hidden />
              {panel.zaloLabel}
            </a>
            {panel.messengerHref && (
              <a href={panel.messengerHref} target="_blank" rel="noopener noreferrer" data-contact="messenger" className="inline-flex items-center gap-1.5 text-mv-deep-navy hover:underline">
                <MessageCircle className="size-4" aria-hidden />
                {panel.messengerLabel}
              </a>
            )}
            <a href={`tel:${tel}`} data-contact="phone" className="inline-flex items-center gap-1.5 text-amber-700 hover:underline">
              <Phone className="size-4" aria-hidden />
              {panel.callLabel} {phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
