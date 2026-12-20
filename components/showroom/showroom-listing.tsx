import { SafeImage as Image } from '@/components/showroom/safe-image'
import Link from 'next/link'
import { Ship, Building2, ArrowRight, Waves } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ShowroomHero, type HeroPhoto } from '@/components/showroom/showroom-hero'
import { ShowroomCard } from '@/components/showroom/showroom-card'
import { getPublicProductTags } from '@/lib/product-tags/public'
import { productTagKey, showroomProductType } from '@/lib/product-tags/product-ref'
import { ShowroomConsultationForm } from '@/components/showroom/showroom-consultation-form'
import { ShowroomListingJsonLd, ShowroomFaqJsonLd } from '@/components/showroom/showroom-json-ld'
import { ShowroomAudiences, ShowroomCompareTable, ShowroomFaq, ShowroomGuide, ShowroomSteps } from '@/components/showroom/showroom-editorial'
import { SHOWROOM_EDITORIAL, type ShowroomEditorial } from '@/lib/showroom/showroom-content'
import { groupCruises } from '@/lib/showroom/cruise-groups'
import { getCmsPageContent } from '@/lib/cms/page-content'
import type { CruisePageContent } from '@/lib/showroom/cruise-page-content'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { getShowroom, groupByArea, groupByRegion, type ShowroomAreaGroup } from '@/lib/showroom/showroom-repository'
import type { ShowroomItem, ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'
import { SHOWROOM_THEME, type ShowroomTheme } from '@/lib/showroom/showroom-theme'
import { cn } from '@/lib/utils'
import { PromoSlot } from '@/components/promo/promo-slot'
import { MascotHeading } from '@/components/mascot/mascot-heading'
import { HotelFilterPanel } from '@/components/showroom/hotel-filter-panel'
import { hotelFilterData, hotelFilterGroups } from '@/lib/showroom/hotel-spec'
import { HOTEL_SPEC_CMS_KEY } from '@/lib/showroom/hotel-spec-content'

const realPhoto = (item: ShowroomItem) => item.gallery.find((image) => !image.illustrative)

async function AreaSection({ group, basePath, noun, theme }: { group: ShowroomAreaGroup; basePath: string; noun: string; theme: ShowroomTheme }) {
  // Real-data tags (migrations/0070); cached per request, never change the order.
  const tags = await getPublicProductTags()
  const bannerItem = group.items.find(realPhoto) ?? group.items[0]
  const bannerSrc = group.area.coverImage ?? ((bannerItem && realPhoto(bannerItem)) ?? bannerItem?.gallery[0])?.src
  return (
    <section id={group.area.slug} className="scroll-mt-36" data-area-section="">
      <div className="relative isolate overflow-hidden rounded-3xl bg-mv-deep-navy">
        {bannerSrc && (
          <Image src={bannerSrc} alt="" fill sizes="(min-width: 1280px) 1200px, 100vw" className="-z-10 object-cover" />
        )}
        <div className={cn('absolute inset-0 -z-10', theme.bannerOverlay)} aria-hidden />
        <div className="flex min-h-44 flex-col justify-end gap-2 p-6 sm:min-h-56 sm:p-8">
          <span className="w-fit rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur">
            {group.items.length} {noun}
          </span>
          <h3 className="font-display text-3xl font-extrabold text-white drop-shadow sm:text-4xl">{group.area.name}</h3>
          {group.area.description && <p className="max-w-xl text-sm text-white/90 sm:text-base">{group.area.description}</p>}
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {group.items.map((item) => (
          <div key={item.id} className="h-full" {...(item.kind === 'HOTEL' ? hotelFilterData(item) : {})}>
            <ShowroomCard item={item} href={`${basePath}/${item.slug}`} areaName={group.area.name} popularity={tags[productTagKey(showroomProductType(item.kind), item.slug)]} />
          </div>
        ))}
      </div>
    </section>
  )
}

/** Real (non stand-in) photos beyond each cover: pools, cabins, restaurants. */
function PhotoStrip({ items, basePath, kind, theme }: { items: ShowroomItem[]; basePath: string; kind: ShowroomKind; theme: ShowroomTheme }) {
  const seen = new Set<string>()
  const photos: HeroPhoto[] = []
  // Round-robin across items so one ship does not fill the whole strip.
  for (let index = 1; index < 8 && photos.length < 10; index++) {
    for (const item of items) {
      const image = item.gallery[index]
      if (!image || image.illustrative || seen.has(image.src) || photos.length >= 10) continue
      seen.add(image.src)
      photos.push({ src: image.src, alt: image.alt, href: `${basePath}/${item.slug}`, label: image.alt })
    }
  }
  if (photos.length < 5) return null
  // Two mirrored blocks (big photo + four small) fill a 4-column grid with no gaps.
  const shown = photos.slice(0, photos.length >= 10 ? 10 : 5)
  const spans: Record<number, string> = {
    0: 'sm:col-span-2 sm:row-span-2',
    9: 'sm:col-span-2 sm:row-span-2 sm:col-start-3 sm:row-start-3',
  }
  return (
    <section>
      {/* Hotels have no "Chọn vịnh" guide, so Phượng (09 thư giãn) stands here; cruises show it beside the guide. */}
      <MascotHeading spot="spotRelax" enabled={kind === 'HOTEL'}>
        <p className={cn('text-xs font-semibold tracking-[0.18em] uppercase', theme.eyebrow)}>{kind === 'CRUISE' ? 'Trên tàu có gì' : 'Không gian nghỉ dưỡng'}</p>
        <h2 className="mt-2 font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">
          {kind === 'CRUISE' ? 'Hồ bơi, cabin, nhà hàng: xem tận mắt trước khi chọn' : 'Phòng nghỉ, hồ bơi, nhà hàng'}
        </h2>
      </MascotHeading>
      <div className="mt-6 grid auto-rows-[150px] grid-cols-2 gap-3 sm:grid-flow-dense sm:auto-rows-[170px] sm:grid-cols-4">
        {shown.map((photo, index) => (
          <Link
            key={photo.src}
            href={photo.href ?? '#'}
            className={cn('group relative overflow-hidden rounded-2xl shadow-soft', spans[index])}
          >
            <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pt-10 pb-2.5 text-xs font-semibold text-white">
              {photo.label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

/** Heading that opens a cruise group ("Du thuyền biển & vịnh", "Du thuyền sông"). */
function GroupHeading({ id, group, theme }: { id: string; group: CruisePageContent['seaGroup']; theme: ShowroomTheme }) {
  return (
    <div id={id} className="scroll-mt-36">
      <p className={cn('flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase', theme.eyebrow)}>
        <span className={cn('h-0.5 w-10 rounded-full', theme.eyebrowLine)} />
        {group.eyebrow}
      </p>
      <h2 className="mt-3 font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">{group.title}</h2>
      <p className="mt-3 max-w-3xl text-foreground/75">{group.description}</p>
    </div>
  )
}

/**
 * A river route with no ship listed yet (brief item 15): photo, where it
 * is, what the trip is like, and a way to ask. Ships appear in its place
 * once Minh Việt adds them in Admin → Showroom.
 */
function RiverRouteCard({ group, copy, theme }: { group: ShowroomAreaGroup; copy: CruisePageContent['riverGroup']; theme: ShowroomTheme }) {
  const { area } = group
  return (
    <article id={area.slug} className="group flex scroll-mt-36 flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-cyan-100">
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400">
        {area.coverImage ? (
          <Image
            src={area.coverImage}
            alt={area.name}
            fill
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : (
          <Waves className="absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2 text-white/40" aria-hidden />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-sky-950/80 via-sky-900/20 to-transparent" aria-hidden />
        <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-cyan-800 shadow-sm">
          {copy.pendingBadge}
        </span>
        <h3 className="absolute inset-x-5 bottom-4 font-display text-2xl font-extrabold text-white drop-shadow">{area.name}</h3>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        {area.description && <p className="text-sm leading-relaxed text-foreground/85">{area.description}</p>}
        <p className="text-xs text-muted-foreground">{copy.pendingNote}</p>
        <a
          href="#bao-gia"
          className={cn('mt-auto inline-flex w-fit items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors', theme.cta)}
        >
          {copy.ctaLabel} <ArrowRight className="size-4" />
        </a>
      </div>
    </article>
  )
}

/** CMS text for /cruises in the shape the shared editorial blocks read. */
function cruiseEditorial(content: CruisePageContent): ShowroomEditorial {
  return {
    guideTitle: content.guide.title,
    guideIntro: content.guide.intro,
    guides: content.guide.cards.map((card) => ({ ...card, areaSlug: card.areaSlug || undefined })),
    audienceTitle: content.audiences.title,
    audiences: content.audiences.items,
    steps: content.steps,
    faqs: content.faqs,
  }
}

function heroPhotos(items: ShowroomItem[], groups: ShowroomAreaGroup[], basePath: string, fallback: string): HeroPhoto[] {
  // Order: real product photos (featured first), then area scenery, then stand-in covers.
  const real = items.filter(realPhoto)
  const candidates: HeroPhoto[] = [
    ...[...real.filter((item) => item.isFeatured), ...real.filter((item) => !item.isFeatured)].map((item) => {
      const image = realPhoto(item)!
      return { src: image.src, alt: image.alt, href: `${basePath}/${item.slug}`, label: item.name }
    }),
    ...groups.flatMap((group) =>
      group.area.coverImage ? [{ src: group.area.coverImage, alt: group.area.name, href: `#${group.area.slug}`, label: group.area.name }] : [],
    ),
    ...items.flatMap((item) =>
      item.gallery[0] ? [{ src: item.gallery[0].src, alt: item.gallery[0].alt, href: `${basePath}/${item.slug}`, label: item.name }] : [],
    ),
  ]
  const seen = new Set<string>()
  const photos = candidates.filter((photo) => !seen.has(photo.src) && seen.add(photo.src)).slice(0, 4)
  return photos.length > 0 ? photos : [{ src: fallback, alt: '' }]
}

/** Shared listing page for /cruises (grouped by bay) and /hotels (grouped by region → area). */
export async function ShowroomListing({ kind }: { kind: ShowroomKind }) {
  return kind === 'CRUISE' ? <CruiseListing /> : <HotelListing />
}

/** /cruises: two groups, sea & bay areas then river routes (brief item 15). Text from Admin → Nội dung trang → Du thuyền. */
async function CruiseListing() {
  const config = SHOWROOM_CONFIG.CRUISE
  const [data, content] = await Promise.all([getShowroom('CRUISE'), getCmsPageContent('cruises')])
  const { sea, river } = groupCruises(data.areas, data.items)
  const theme = SHOWROOM_THEME.CRUISE
  const editorial = cruiseEditorial(content)
  const allGroups = [...sea, ...river]
  const listedItems = allGroups.flatMap((group) => group.items)
  const stats = [{ value: String(listedItems.length), label: content.hero.itemCountLabel }]
  if (sea.length > 0) stats.push({ value: String(sea.length), label: content.seaGroup.countLabel })
  if (river.length > 0) stats.push({ value: String(river.length), label: content.riverGroup.countLabel })
  const emptyRivers = river.filter((group) => group.items.length === 0)
  const riversWithShips = river.filter((group) => group.items.length > 0)

  return (
    <SiteChrome>
      <ShowroomListingJsonLd config={config} items={listedItems} />
      <ShowroomFaqJsonLd faqs={editorial.faqs} />
      <ShowroomHero
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
        description={content.hero.description}
        photos={heroPhotos(listedItems, allGroups, config.basePath, content.hero.image.src)}
        theme={theme}
        stats={stats}
        breadcrumb={config.label}
        anchors={allGroups.map((group) => ({ id: group.area.slug, label: group.area.name, count: group.items.length }))}
      />
      <PromoSlot placement="SERVICE_TOP" path={config.basePath} />

      <div className="bg-white py-14 lg:py-20">
        <div className="container-mv flex flex-col gap-16 lg:gap-20">
          <ShowroomGuide editorial={editorial} eyebrow={content.guide.eyebrow} availableAreas={new Set(sea.map((group) => group.area.slug))} />
          <PhotoStrip items={listedItems} basePath={config.basePath} kind="CRUISE" theme={theme} />
          {allGroups.length === 0 && (
            <div className="rounded-2xl border border-dashed border-mv-border-soft p-10 text-center">
              <Ship className="mx-auto size-8 text-mv-journey-blue" />
              <p className="mt-3 text-muted-foreground">Danh sách đang được cập nhật. Gọi hoặc nhắn Zalo để Minh Việt gợi ý tàu phù hợp.</p>
            </div>
          )}

          {sea.length > 0 && (
            <div className="flex flex-col gap-12">
              <GroupHeading id="du-thuyen-bien" group={content.seaGroup} theme={theme} />
              {sea.map((group) => (
                <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} theme={theme} />
              ))}
            </div>
          )}
        </div>
      </div>

      {river.length > 0 && (
        <div className={cn('py-14 lg:py-20', theme.band)}>
          <div className="container-mv flex flex-col gap-12">
            <GroupHeading id="du-thuyen-song" group={content.riverGroup} theme={theme} />
            {riversWithShips.map((group) => (
              <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} theme={theme} />
            ))}
            {emptyRivers.length > 0 && (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {emptyRivers.map((group) => (
                  <RiverRouteCard key={group.area.id} group={group} copy={content.riverGroup} theme={theme} />
                ))}
              </div>
            )}
            {content.riverGroup.photoCredit && <p className="-mt-6 text-xs text-muted-foreground">{content.riverGroup.photoCredit}</p>}
          </div>
        </div>
      )}

      <div className="bg-white py-14 lg:py-20">
        <div className="container-mv flex flex-col gap-16 lg:gap-20">
          <ShowroomCompareTable items={listedItems} areas={data.areas} basePath={config.basePath} />
          <ShowroomAudiences editorial={editorial} items={listedItems} basePath={config.basePath} />
          <ShowroomSteps editorial={editorial} />
          <ShowroomFaq editorial={editorial} />
          <NotFoundNote kind="CRUISE" noun={config.noun} />
        </div>
      </div>

      <ShowroomConsultationForm config={config} />
    </SiteChrome>
  )
}

function NotFoundNote({ kind, noun }: { kind: ShowroomKind; noun: string }) {
  return (
    <div className="rounded-2xl bg-mv-ice-blue p-6 text-sm text-mv-deep-navy/80 sm:p-8">
      <p className="font-semibold text-mv-deep-navy">Không thấy {noun} bạn cần?</p>
      <p className="mt-1">
        Đây là những {noun} Minh Việt hay đặt cho khách. Minh Việt vẫn đặt được nhiều nơi khác:{' '}
        <a href="#bao-gia" className="font-semibold text-mv-journey-blue hover:underline">
          gửi yêu cầu
        </a>{' '}
        hoặc xem thêm{' '}
        <Link href={kind === 'CRUISE' ? '/hotels' : '/cruises'} className="font-semibold text-mv-journey-blue hover:underline">
          {kind === 'CRUISE' ? 'khách sạn' : 'du thuyền'}
        </Link>
        ,{' '}
        <Link href="/combo" className="font-semibold text-mv-journey-blue hover:underline">
          combo
        </Link>
        .
      </p>
    </div>
  )
}

/** /hotels: unchanged by item 15, grouped by region → area. */
async function HotelListing() {
  const kind: ShowroomKind = 'HOTEL'
  const config = SHOWROOM_CONFIG[kind]
  const [data, hotelContent] = await Promise.all([getShowroom(kind), getCmsPageContent(HOTEL_SPEC_CMS_KEY)])
  const areaGroups = groupByArea(data)
  const regionGroups = groupByRegion(data)
  const theme = SHOWROOM_THEME[kind]
  const editorial = SHOWROOM_EDITORIAL[kind]
  const listedItems = areaGroups.flatMap((group) => group.items)
  const f = hotelContent.filters
  const filterGroups = hotelFilterGroups(listedItems, {
    beach: f.facetBeach,
    pool: f.facetPool,
    meeting200: f.facetMeeting,
    kidsClub: f.facetKids,
    airportTransfer: f.facetAirport,
  }, f.starsUnverified)
  // Worth showing once the spec cards are filled: at least one group with a real choice.
  const showFilters = listedItems.length > 1 && Object.values(filterGroups).some((options) => options.length > 0)

  return (
    <SiteChrome>
      <ShowroomListingJsonLd config={config} items={listedItems} />
      <ShowroomFaqJsonLd faqs={editorial.faqs} />
      <ShowroomHero
        eyebrow={config.heroEyebrow}
        title={config.heroTitle}
        description={config.heroDescription}
        photos={heroPhotos(listedItems, areaGroups, config.basePath, config.heroImage)}
        theme={theme}
        stats={[
          { value: String(listedItems.length), label: 'khách sạn, resort' },
          { value: String(areaGroups.length), label: 'điểm đến' },
        ]}
        breadcrumb={config.label}
        anchors={areaGroups.map((group) => ({ id: group.area.slug, label: group.area.name, count: group.items.length }))}
      />
      <PromoSlot placement="SERVICE_TOP" path={config.basePath} />

      <div className="bg-white py-14 lg:py-20">
        <div className="container-mv flex flex-col gap-16 lg:gap-20">
          <ShowroomGuide editorial={editorial} availableAreas={new Set(areaGroups.map((group) => group.area.slug))} />
          {areaGroups.length === 0 && (
            <div className="rounded-2xl border border-dashed border-mv-border-soft p-10 text-center">
              <Building2 className="mx-auto size-8 text-mv-journey-blue" />
              <p className="mt-3 text-muted-foreground">
                Danh sách đang được cập nhật. Gọi hoặc nhắn Zalo để Minh Việt gợi ý {config.noun} phù hợp.
              </p>
            </div>
          )}

          {showFilters && <HotelFilterPanel groups={filterGroups} text={f} containerId="danh-sach-khach-san" />}

          <div id="danh-sach-khach-san" className="flex flex-col gap-16 lg:gap-20">
          {regionGroups.map((region) => (
            <div key={region.region} className="flex flex-col gap-12" data-region="">
              <h2 className="flex items-center gap-4 font-display text-sm font-semibold tracking-[0.18em] text-[#a57a2c] uppercase">
                {region.region}
                <span className="h-px flex-1 bg-gold/40" />
              </h2>
              {region.areas.map((group) => (
                <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} theme={theme} />
              ))}
            </div>
          ))}
          </div>

          {/* Audit 20/12 (mục G): filter and list come first, so a phone visitor reaches them without scrolling past the photos. */}
          <PhotoStrip items={listedItems} basePath={config.basePath} kind={kind} theme={theme} />

          <ShowroomAudiences editorial={editorial} items={listedItems} basePath={config.basePath} />
          <ShowroomSteps editorial={editorial} />
          <ShowroomFaq editorial={editorial} />
          <NotFoundNote kind={kind} noun={config.noun} />
        </div>
      </div>

      <ShowroomConsultationForm config={config} />
    </SiteChrome>
  )
}
