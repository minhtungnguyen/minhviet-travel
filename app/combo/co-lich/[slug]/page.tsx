import { shareImage } from '@/lib/media/optimized-image'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PhotoCountButton, PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SiteChrome } from '@/components/site/site-chrome'
import { Breadcrumbs } from '@/components/showroom/showroom-ui'
import { SectionHeading } from '@/components/homepage/section-heading'
import { TrackViewItem } from '@/components/analytics/track-view-item'
import { ComboBooking } from '@/components/scheduled-combos/combo-booking'
import { ComboQuoteTabs } from '@/components/scheduled-combos/combo-quote-tabs'
import { SITE_URL } from '@/constants/seo'
import { getHomepageContent } from '@/lib/cms/client'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { SCHEDULED_COMBO_CMS_KEY } from '@/lib/scheduled-combos/cms-content'
import { bookableDepartures, comboHref, comboPriceFrom, seatsCheckedLabel, shownAvailability } from '@/lib/scheduled-combos/derive'
import { getScheduledCombo, getScheduledCombos } from '@/lib/scheduled-combos/public'
import type { Combo } from '@/lib/scheduled-combos/schema'
import { pickSeo, showroomProductAutoSeo } from '@/lib/seo/auto-seo'
import { getShowroomPage } from '@/lib/showroom/catalog-repository'
import { SHOWROOM_ZALO_HREF } from '@/lib/showroom/page-content'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/** Prices, seats and the booking cut-off move during the day. */
export const revalidate = 300
/** Combos added in the admin get a page on first visit, no redeploy needed. */
export const dynamicParams = true

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  return (await getScheduledCombos()).map(({ slug }) => ({ slug }))
}

const seoOf = (combo: Combo) =>
  pickSeo(
    { title: combo.seoTitle, description: combo.seoDescription },
    showroomProductAutoSeo({ kind: 'combo', title: combo.departureCity ? `Combo ${combo.departureCity} – ${combo.destination}` : combo.name, summary: combo.summary, destinationName: combo.destination, highlights: combo.highlights }),
  )

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const combo = await getScheduledCombo((await params).slug)
  if (!combo) return { title: 'Không tìm thấy | Minh Việt Travel' }
  const { title, description } = seoOf(combo)
  const path = comboHref(combo.slug)
  const image = combo.gallery[0]
  const images = image ? [{ url: shareImage(image.src), alt: image.alt }] : undefined
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: `${SITE_URL}${path}`, locale: 'vi_VN', type: 'website', images },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image && [shareImage(image.src)] },
  }
}

function productJsonLd(combo: Combo, description: string, today: string) {
  const from = comboPriceFrom(combo, today)
  const url = `${SITE_URL}${comboHref(combo.slug)}`
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Combo du lịch', item: `${SITE_URL}/combo` },
        { '@type': 'ListItem', position: 3, name: combo.name, item: url },
      ],
    },
    {
      '@type': 'Product',
      name: combo.name,
      description,
      url,
      ...(combo.gallery.length ? { image: combo.gallery.map((g) => new URL(g.src, SITE_URL).href) } : {}),
      ...(from ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: from.amount, offerCount: bookableDepartures(combo, today).length, url } } : {}),
    },
  ]
  return { '@context': 'https://schema.org', '@graph': graph }
}

function TextList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h2 className="mb-3 font-display text-xl font-bold text-mv-deep-navy">{title}</h2>
      <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-mv-deep-navy">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  )
}

export default async function ScheduledComboPage({ params }: Props) {
  const combo = await getScheduledCombo((await params).slug)
  if (!combo) notFound()
  const [{ detail, availability, components, listing }, { finalCta, coreServices }, page] = await Promise.all([
    getCmsPageContent(SCHEDULED_COMBO_CMS_KEY),
    getHomepageContent(),
    getShowroomPage('combo'),
  ])
  const now = new Date()
  const today = todayInVietnam()
  // Only what a visitor may see goes to the browser.
  const departures = bookableDepartures(combo, today).map(({ id, departureDate, returnDate, outboundCode, outboundTime, returnCode, returnTime, prices, availability: a }) => ({
    id, departureDate, returnDate, outboundCode, outboundTime, returnCode, returnTime, prices, availability: shownAvailability({ availability: a }, combo, now),
  }))
  const services = coreServices.groups.flatMap((g) => g.services).map((s) => ({ value: s.id, label: s.title }))
  const own = { value: page.serviceValue, label: page.label }
  const photos = viewerPhotos(combo.gallery, combo.name)
  const [cover, second] = photos
  const tags = [...combo.components.map((c) => components[c]), combo.carrier, listing.perPerson].filter(Boolean)

  return (
    <SiteChrome>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(productJsonLd(combo, seoOf(combo).description, today)) }} />
      <TrackViewItem contentType="combo" itemId={combo.slug} itemName={combo.name} itemCategory={combo.destination} />
      <div className="bg-mv-ice-blue">
        <div className="container-mv pb-14 pt-32 lg:pt-52">
          <Breadcrumbs items={[{ label: 'Trang chủ', href: '/' }, { label: page.label, href: '/combo' }, { label: combo.destination }]} />
          {cover && (
            <PhotoGallery photos={photos} title={combo.name}>
            <div className={`relative grid gap-3.5 ${second ? 'sm:grid-cols-[2fr_1fr]' : ''}`}>
              {[cover, second].filter(Boolean).map((img, i) => (
                <PhotoTrigger key={img.src} index={i} label={img.alt} className={`h-56 rounded-3xl sm:h-[300px] ${i ? 'hidden sm:block' : ''}`}>
                  <Image src={img.src} alt={img.alt} fill priority={i === 0} sizes={i ? '400px' : '(min-width: 1024px) 800px, 100vw'} className="object-cover" />
                </PhotoTrigger>
              ))}
              <PhotoCountButton />
            </div>
            </PhotoGallery>
          )}
          <h1 className="mt-6 text-balance font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-[40px]">{combo.name}</h1>
          {combo.summary && <p className="mt-3 max-w-3xl text-lg leading-relaxed text-mv-slate">{combo.summary}</p>}
          <ul className="mb-7 mt-4 flex flex-wrap gap-2">
            {tags.map((t) => <li key={t} className="rounded-full bg-mv-mist-blue px-3 py-1 text-[13px] font-semibold text-mv-royal-deep">{t}</li>)}
          </ul>

          <ComboBooking
            departures={departures}
            priceClasses={combo.priceClasses.map(({ key, label, detail: d }) => ({ key, label, detail: d }))}
            ageBands={combo.ageBands}
            cutoffDays={combo.bookingCutoffDays}
            text={detail}
            availability={availability}
            askPrice={listing.askPrice}
            zaloHref={SHOWROOM_ZALO_HREF}
            seatsChecked={seatsCheckedLabel(combo, now)}
            hasFlight={combo.components.includes('FLIGHT')}
          >
            <section className="grid gap-7 rounded-3xl border border-mv-border-soft bg-white p-5 sm:grid-cols-2 sm:p-6">
              {combo.highlights.length > 0 && <div className="sm:col-span-2"><TextList title={detail.highlights} items={combo.highlights} /></div>}
              <TextList title={detail.includes} items={combo.includes} />
              <TextList title={detail.excludes} items={combo.excludes} />
              <TextList title={detail.notes} items={combo.notes} />
              <TextList title={detail.policy} items={combo.cancellationPolicy} />
              {detail.extras.length > 0 && (
                <div>
                  <h2 className="mb-3 font-display text-xl font-bold text-mv-deep-navy">{detail.extrasTitle}</h2>
                  <ul className="space-y-2.5 text-[15px] font-semibold text-mv-royal">
                    {detail.extras.map((e) => <li key={e.href}><Link href={e.href} className="hover:underline">{e.label}</Link></li>)}
                  </ul>
                </div>
              )}
            </section>
          </ComboBooking>
        </div>
      </div>
      <section id="bao-gia" className="scroll-mt-28 border-t border-mv-border-soft bg-gradient-mv-consultation py-14 lg:py-20">
        <div className="container-mv">
          <SectionHeading eyebrow={page.label} title={detail.formTitle} description={detail.formText} align="center" className="mx-auto max-w-xl" />
          <div className="mx-auto mt-10 max-w-xl">
            <ComboQuoteTabs content={finalCta} serviceOptions={services.some((o) => o.value === own.value) ? services : [own, ...services]} serviceValue={own.value} comboName={combo.name} />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
