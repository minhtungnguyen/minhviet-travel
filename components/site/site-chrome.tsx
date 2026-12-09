import { SiteHeader } from '@/components/site/site-header'
import { SiteFooter } from '@/components/site/site-footer'
import { AboveFooterPromo } from '@/components/promo/sitewide-promos'
import { ContactDock } from '@/components/site/contact-dock'
import { MascotDock } from '@/components/mascot/mascot-dock'
import { SiteInfoOverride } from '@/components/site/site-info-override'

export function SiteChrome({
  children,
  contactOverride,
}: {
  children: React.ReactNode
  /** A page with its own hotline / Zalo (from that page's CMS content). Header, dock and forms use it; empty = company hotline. */
  contactOverride?: { hotline?: string; zaloHref?: string }
}) {
  const chrome = (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main id="main-content" className="flex-1">{children}</main>
      <AboveFooterPromo />
      <SiteFooter />
      {/* Room for the phone contact bar, placed after the footer in the
          footer's own colour: the bar never covers the last links, and the
          page no longer shows a blank white band between the last section
          and the newsletter strip (brief mục 10). */}
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] bg-mv-royal-deep sm:hidden" />
      <ContactDock />
      <MascotDock />
    </div>
  )
  if (!contactOverride) return chrome
  return (
    <SiteInfoOverride hotline={contactOverride.hotline} zaloHref={contactOverride.zaloHref}>
      {chrome}
    </SiteInfoOverride>
  )
}
