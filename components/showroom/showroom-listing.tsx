import { SafeImage as Image } from '@/components/showroom/safe-image'
import Link from 'next/link'
import { Ship, Building2 } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ShowroomHero, type HeroPhoto } from '@/components/showroom/showroom-hero'
import { ShowroomCard } from '@/components/showroom/showroom-card'
import { ShowroomConsultationForm } from '@/components/showroom/showroom-consultation-form'
import { ShowroomListingJsonLd, ShowroomFaqJsonLd } from '@/components/showroom/showroom-json-ld'
import { ShowroomAudiences, ShowroomCompareTable, ShowroomFaq, ShowroomGuide, ShowroomSteps } from '@/components/showroom/showroom-editorial'
import { SHOWROOM_EDITORIAL } from '@/lib/showroom/showroom-content'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { getShowroom, groupByArea, groupByRegion, type ShowroomAreaGroup } from '@/lib/showroom/showroom-repository'
import type { ShowroomItem, ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'
import { SHOWROOM_THEME, type ShowroomTheme } from '@/lib/showroom/showroom-theme'
import { cn } from '@/lib/utils'
import { PromoSlot } from '@/components/promo/promo-slot'

const realPhoto = (item: ShowroomItem) => item.gallery.find((image) => !image.illustrative)

function AreaSection({ group, basePath, noun, theme }: { group: ShowroomAreaGroup; basePath: string; noun: string; theme: ShowroomTheme }) {
  const bannerItem = group.items.find(realPhoto) ?? group.items[0]
  const bannerSrc = group.area.coverImage ?? ((bannerItem && realPhoto(bannerItem)) ?? bannerItem?.gallery[0])?.src
  return (
    <section id={group.area.slug} className="scroll-mt-36">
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
          <ShowroomCard key={item.id} item={item} href={`${basePath}/${item.slug}`} areaName={group.area.name} />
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
      <p className={cn('text-xs font-semibold tracking-[0.18em] uppercase', theme.eyebrow)}>{kind === 'CRUISE' ? 'Trên tàu có gì' : 'Không gian nghỉ dưỡng'}</p>
      <h2 className="mt-2 font-display text-2xl font-bold text-mv-deep-navy sm:text-3xl">
        {kind === 'CRUISE' ? 'Hồ bơi, cabin, nhà hàng: xem tận mắt trước khi chọn' : 'Phòng nghỉ, hồ bơi, nhà hàng'}
      </h2>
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
  const config = SHOWROOM_CONFIG[kind]
  const data = await getShowroom(kind)
  const areaGroups = groupByArea(data)
  const regionGroups = kind === 'HOTEL' ? groupByRegion(data) : []
  const Icon = kind === 'CRUISE' ? Ship : Building2
  const theme = SHOWROOM_THEME[kind]
  const editorial = SHOWROOM_EDITORIAL[kind]
  const listedItems = areaGroups.flatMap((group) => group.items)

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
          { value: String(listedItems.length), label: kind === 'CRUISE' ? 'du thuyền' : 'khách sạn, resort' },
          { value: String(areaGroups.length), label: kind === 'CRUISE' ? 'vùng biển' : 'điểm đến' },
        ]}
        breadcrumb={config.label}
        anchors={areaGroups.map((group) => ({ id: group.area.slug, label: group.area.name, count: group.items.length }))}
      />
      <PromoSlot placement="SERVICE_TOP" path={config.basePath} />

      <div className="bg-white py-14 lg:py-20">
        <div className="container-mv flex flex-col gap-16 lg:gap-20">
          <ShowroomGuide editorial={editorial} availableAreas={new Set(areaGroups.map((group) => group.area.slug))} />
          <PhotoStrip items={listedItems} basePath={config.basePath} kind={kind} theme={theme} />
          {areaGroups.length === 0 && (
            <div className="rounded-2xl border border-dashed border-mv-border-soft p-10 text-center">
              <Icon className="mx-auto size-8 text-mv-journey-blue" />
              <p className="mt-3 text-muted-foreground">
                Danh sách đang được cập nhật. Gọi hoặc nhắn Zalo để Minh Việt gợi ý {config.noun} phù hợp.
              </p>
            </div>
          )}

          {kind === 'CRUISE' &&
            areaGroups.map((group) => <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} theme={theme} />)}

          {kind === 'HOTEL' &&
            regionGroups.map((region) => (
              <div key={region.region} className="flex flex-col gap-12">
                <h2 className="flex items-center gap-4 font-display text-sm font-semibold tracking-[0.18em] text-[#a57a2c] uppercase">
                  {region.region}
                  <span className="h-px flex-1 bg-gold/40" />
                </h2>
                {region.areas.map((group) => (
                  <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} theme={theme} />
                ))}
              </div>
            ))}

          {kind === 'CRUISE' && <ShowroomCompareTable items={listedItems} areas={data.areas} basePath={config.basePath} />}
          <ShowroomAudiences editorial={editorial} items={listedItems} basePath={config.basePath} />
          <ShowroomSteps editorial={editorial} />
          <ShowroomFaq editorial={editorial} />

          <div className="rounded-2xl bg-mv-ice-blue p-6 text-sm text-mv-deep-navy/80 sm:p-8">
            <p className="font-semibold text-mv-deep-navy">Không thấy {config.noun} bạn cần?</p>
            <p className="mt-1">
              Đây là những {config.noun} Minh Việt hay đặt cho khách. Minh Việt vẫn đặt được nhiều nơi khác:{' '}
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
        </div>
      </div>

      <ShowroomConsultationForm config={config} />
    </SiteChrome>
  )
}
