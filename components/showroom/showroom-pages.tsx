import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { notFound } from 'next/navigation'
import { TrackViewItem } from '@/components/analytics/track-view-item'
import { TrackProductEngagement } from '@/components/analytics/track-product-engagement'
import { getPublicProductTags } from '@/lib/product-tags/public'
import { productTagKey } from '@/lib/product-tags/product-ref'
import { SiteChrome } from '@/components/site/site-chrome'
import { PromoSlot } from '@/components/promo/promo-slot'
import { SITE_URL } from '@/constants/seo'
import { findProduct, getShowroomCatalog, getShowroomPage, groupByDestination, relatedProducts } from '@/lib/showroom/catalog-repository'
import type { ShowroomKind } from '@/lib/showroom/schema'
import {
  ShowroomBenefits,
  ShowroomFaq,
  ShowroomHero,
  ShowroomListing,
  ShowroomQuoteSection,
  ShowroomRelatedLinks,
  ShowroomSteps,
} from '@/components/showroom/showroom-sections'
import { ServiceTopicArticles } from '@/components/content/service-topic-articles'
import { ProductDetailBody, ProductDetailHero, productFaqs } from '@/components/showroom/product-detail'
import { ShowroomLandingJsonLd, ShowroomProductJsonLd } from '@/components/showroom/product-json-ld'
import { ParkExperiences, ParkGallery, TicketHero, TicketSpotlight } from '@/components/showroom/ticket-sections'
import { showroomProductAutoSeo } from '@/lib/seo/auto-seo'
import { composeMetaDescription, composeSeoTitle } from '@/lib/seo/meta-text'
import { getScheduledCombos } from '@/lib/scheduled-combos/public'
import { ScheduledComboHero, ScheduledComboListing } from '@/components/scheduled-combos/scheduled-combo-sections'

/*
 * Page assemblies for every showroom route. `app/combo/**` and
 * `app/ve-vui-choi/**` are one-line wrappers around these, so both tabs
 * (and any later quote-based tab) stay identical in structure.
 */

function pageMetadata(path: string, title: string, description: string, image: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: `${SITE_URL}${path}`, locale: 'vi_VN', type: 'website', images: [{ url: shareImage(image) }] },
    twitter: { card: 'summary_large_image', title, description, images: [shareImage(image)] },
  }
}

/* ------------------------------- Landing ------------------------------- */

export async function landingMetadata(kind: ShowroomKind): Promise<Metadata> {
  const c = await getShowroomPage(kind)
  return pageMetadata(c.basePath, c.seo.title, c.seo.description, c.seo.ogImage)
}

export async function ShowroomLandingPage({ kind }: { kind: ShowroomKind }) {
  const content = await getShowroomPage(kind)
  const groups = groupByDestination(await getShowroomCatalog(kind))
  // Combos with dates and prices (22/12/2026) lead the page once one is published.
  const scheduled = kind === 'combo' ? await getScheduledCombos() : []
  const hero = content.booking ? <TicketHero content={content} groups={groups} /> : <ShowroomHero content={content} groups={groups} />
  return (
    <SiteChrome>
      <ShowroomLandingJsonLd content={content} groups={groups} />
      {scheduled.length > 0 ? <ScheduledComboHero label={content.label} /> : hero}
      {scheduled.length > 0 && <ScheduledComboListing combos={scheduled} />}
      <PromoSlot placement="SERVICE_TOP" path={content.basePath} />
      {kind === 've-vui-choi' && <TrackProductEngagement view={false} />}
      {content.booking && <TicketSpotlight content={content} groups={groups} />}
      <ShowroomBenefits content={content} />
      <ShowroomListing content={content} groups={groups} />
      <ShowroomSteps content={content} />
      {kind === 've-vui-choi' && <ServiceTopicArticles path={content.basePath} />}
      <ShowroomFaq content={content} />
      <ShowroomQuoteSection content={content} />
      <ShowroomRelatedLinks current={content.basePath} />
    </SiteChrome>
  )
}

/* ----------------------------- Destination ----------------------------- */

export async function destinationStaticParams(kind: ShowroomKind) {
  return groupByDestination(await getShowroomCatalog(kind)).map((g) => ({ destinationSlug: g.destination.slug }))
}

export async function destinationMetadata(kind: ShowroomKind, destinationSlug: string): Promise<Metadata> {
  const c = await getShowroomPage(kind)
  const group = groupByDestination(await getShowroomCatalog(kind)).find((g) => g.destination.slug === destinationSlug)
  if (!group) return {}
  const d = group.destination
  const noun = kind === 'combo' ? 'Combo du lịch' : 'Vé vui chơi'
  const title = composeSeoTitle(`${noun} ${d.name}`)
  const description = composeMetaDescription([`${noun} ${d.name}: ${group.products.map((p) => p.title).slice(0, 3).join(', ')}.`, d.tagline, 'Báo giá theo ngày đi.'], { noMoney: true })
  return pageMetadata(`${c.basePath}/${d.slug}`, title, description, d.image?.src ?? c.seo.ogImage)
}

export async function ShowroomDestinationPage({ kind, destinationSlug }: { kind: ShowroomKind; destinationSlug: string }) {
  const base = await getShowroomPage(kind)
  const all = groupByDestination(await getShowroomCatalog(kind))
  const group = all.find((g) => g.destination.slug === destinationSlug)
  if (!group) notFound()
  const d = group.destination
  const noun = kind === 'combo' ? 'Combo' : 'Vé vui chơi'
  // Same page shell as the landing, narrowed to one destination.
  const content = {
    ...base,
    hero: {
      ...base.hero,
      titleLead: `${noun} ${d.name}`,
      titleAccent: kind === 'combo' ? 'chỉnh theo ngày và số người' : 'báo giá theo ngày đi',
      description: `${d.tagline} Chọn ${kind === 'combo' ? 'combo' : 'vé'} bên dưới, Minh Việt kiểm tra lịch và gửi giá cho bạn.`,
      image: d.image ?? base.hero.image,
    },
    listing: { eyebrow: `${d.name}, ${d.region}`, title: `${noun} tại ${d.name}`, description: d.tagline },
  }
  const path = `${base.basePath}/${d.slug}`
  return (
    <SiteChrome>
      <ShowroomLandingJsonLd content={content} groups={[group]} path={path} />
      <ShowroomHero content={content} groups={[group]} />
      <ShowroomListing content={content} groups={[group]} />
      <ShowroomSteps content={content} />
      <ShowroomQuoteSection content={content} />
      <ShowroomRelatedLinks current={base.basePath} />
    </SiteChrome>
  )
}

/* ------------------------------- Product ------------------------------- */

export async function productStaticParams(kind: ShowroomKind) {
  const catalog = await getShowroomCatalog(kind)
  return groupByDestination(catalog).flatMap((g) => g.products.map((p) => ({ destinationSlug: g.destination.slug, productSlug: p.slug })))
}

export async function productMetadata(kind: ShowroomKind, destinationSlug: string, productSlug: string): Promise<Metadata> {
  const c = await getShowroomPage(kind)
  const found = findProduct(await getShowroomCatalog(kind), productSlug)
  if (!found || found.destination.slug !== destinationSlug) return {}
  const { product, destination } = found
  // No SEO fields in the catalog: always the formula (lib/seo/auto-seo.ts).
  const seo = showroomProductAutoSeo({ kind, title: product.title, summary: product.summary, destinationName: destination.name, highlights: product.highlights })
  return pageMetadata(
    `${c.basePath}/${destination.slug}/${product.slug}`,
    seo.title,
    seo.description,
    (product.image ?? destination.image)?.src ?? c.seo.ogImage,
  )
}

export async function ShowroomProductPage({ kind, destinationSlug, productSlug }: { kind: ShowroomKind; destinationSlug: string; productSlug: string }) {
  const content = await getShowroomPage(kind)
  const catalog = await getShowroomCatalog(kind)
  const found = findProduct(catalog, productSlug)
  if (!found || found.destination.slug !== destinationSlug) notFound()
  const { product, destination } = found
  const isPark = kind === 've-vui-choi'
  const tags = isPark ? await getPublicProductTags() : {}
  return (
    <SiteChrome>
      <TrackViewItem contentType={isPark ? 'attraction' : 'combo'} itemId={product.slug} itemName={product.title} itemCategory={destination.name} />
      {isPark && <TrackProductEngagement />}
      <ShowroomProductJsonLd content={content} product={product} destination={destination} faqs={productFaqs(product)} />
      <ProductDetailHero content={content} product={product} destination={destination} popularity={tags[productTagKey('park', product.slug)]} />
      <ParkGallery product={product} destination={destination} />
      <ParkExperiences product={product} />
      <ProductDetailBody content={content} product={product} related={relatedProducts(catalog, product)} destinations={catalog.destinations} tags={tags} />
      <ShowroomQuoteSection content={content} productTitle={product.title} />
      <ShowroomRelatedLinks current={content.basePath} />
    </SiteChrome>
  )
}
