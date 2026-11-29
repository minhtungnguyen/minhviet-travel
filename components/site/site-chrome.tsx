import { SiteHeader } from '@/components/site/site-header'
import { SiteFooter } from '@/components/site/site-footer'
import { AboveFooterPromo } from '@/components/promo/sitewide-promos'
import { ContactDock } from '@/components/site/contact-dock'

export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      {/* Bottom padding = the phone contact bar's height, so it never covers content. */}
      <main id="main-content" className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-0">{children}</main>
      <AboveFooterPromo />
      <SiteFooter />
      <ContactDock />
    </div>
  )
}
