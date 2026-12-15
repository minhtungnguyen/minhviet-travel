import { productTagKey, showroomProductType, type PublicProductTags } from '@/lib/product-tags/product-ref'
import { PopularityNote } from '@/components/product-tags/popularity-badge'
import Link from 'next/link'
import { Check, ChevronRight, MapPin, Navigation } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ShowroomGallery } from '@/components/showroom/showroom-gallery'
import { ShowroomQuoteCard } from '@/components/showroom/showroom-quote-card'
import { ShowroomCard } from '@/components/showroom/showroom-card'
import { ShowroomConsultationForm } from '@/components/showroom/showroom-consultation-form'
import { ShowroomItemJsonLd } from '@/components/showroom/showroom-json-ld'
import type { ShowroomKindConfig } from '@/lib/showroom/showroom-config'
import type { ShowroomArea, ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import type { HotelSpecContent } from '@/lib/showroom/hotel-spec-content'
import {
  HotelDiningAndPools,
  HotelHeadBadges,
  HotelHighlights,
  HotelHomestay,
  HotelLocation,
  HotelMeeting,
  HotelPolicies,
  HotelRooms,
  HotelSpecTiles,
} from '@/components/showroom/hotel-spec-sections'
import { specTiles } from '@/lib/showroom/hotel-spec'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** Shared detail page ("phòng trưng bày") for one cruise ship or hotel. */
export function ShowroomDetail({
  config,
  item,
  area,
  related,
  tags = {},
  hotelContent,
}: {
  config: ShowroomKindConfig
  item: ShowroomItem
  area?: ShowroomArea
  related: ShowroomItem[]
  /** Real-data tags (migrations/0070). */
  tags?: PublicProductTags
  /** Hotels: fixed text of the spec card (Admin → Nội dung trang → Khách sạn: thẻ thông số). */
  hotelContent?: HotelSpecContent
}) {
  const hotel = config.kind === 'HOTEL' && hotelContent ? hotelContent : null
  // Once the spec card has most of its tiles, the old free-text "Thông số nhanh" would repeat them.
  // Below 4 tiles (e.g. only "Resort 5 sao" set by seed 0054) the old facts stay.
  const showLegacyFacts = item.facts.length > 0 && !(hotel && specTiles(item, item.spec, hotel.tiles).length >= 4)
  const tagOf = (slug: string) => tags[productTagKey(showroomProductType(item.kind), slug)]
  const popularity = tagOf(item.slug)
  const paragraphs = (item.description ?? '').split(/\n\s*\n/).filter(Boolean)

  return (
    <SiteChrome>
      <ShowroomItemJsonLd config={config} item={item} area={area} />

      <section className="bg-gradient-to-b from-white to-mv-ice-blue">
        <div className="container-mv pt-36 pb-10 lg:pt-60">
          <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-mv-journey-blue">Trang chủ</Link>
            <ChevronRight className="size-3.5" />
            <Link href={config.basePath} className="hover:text-mv-journey-blue">{config.label}</Link>
            {area && (
              <>
                <ChevronRight className="size-3.5" />
                <Link href={`${config.basePath}#${area.slug}`} className="hover:text-mv-journey-blue">{area.name}</Link>
              </>
            )}
            <ChevronRight className="size-3.5" />
            <span className="text-mv-deep-navy">{item.name}</span>
          </nav>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {hotel ? (
              <HotelHeadBadges item={item} fallbackLabel={item.classLabel} />
            ) : (
              item.classLabel && <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-[#8a6420]">{item.classLabel}</span>
            )}
            {area && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-mv-journey-blue shadow-sm">
                <MapPin className="size-3.5" /> {area.name}
              </span>
            )}
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-mv-deep-navy sm:text-4xl lg:text-5xl">{item.name}</h1>
          {popularity && <PopularityNote tag={popularity} className="mt-3" />}
          {item.tagline && <p className="mt-3 text-lg text-foreground/70">{item.tagline}</p>}

          <div className="mt-8">
            <ShowroomGallery images={item.gallery} name={item.name} />
          </div>
        </div>
      </section>

      <div className="bg-white py-14 lg:py-16">
        <div className="container-mv grid gap-12 lg:grid-cols-[1.7fr_1fr] lg:gap-14">
          <div className="flex min-w-0 flex-col gap-12">
            <section>
              <p className="text-lg leading-relaxed text-foreground/85">{item.summary}</p>
              {paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 32)} className="mt-4 leading-relaxed text-foreground/75">
                  {paragraph}
                </p>
              ))}
            </section>

            {hotel && <HotelSpecTiles item={item} content={hotel} />}
            {hotel && <HotelHighlights spec={item.spec} content={hotel} />}

            {showLegacyFacts && (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {item.facts.map((fact) => (
                  <div key={fact.label} className="rounded-xl border border-mv-border-soft bg-mv-ice-blue/60 p-4">
                    <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                    <dd className="mt-1 font-semibold text-mv-deep-navy">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {item.amenities.length > 0 && (
              <Section title="Tiện ích">
                <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {item.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-start gap-2.5 text-foreground/85">
                      <Check className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {amenity}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {hotel && <HotelRooms spec={item.spec} content={hotel} />}
            {hotel && <HotelDiningAndPools spec={item.spec} content={hotel} />}

            {item.roomTypes.length > 0 && !(hotel && item.spec.rooms.length > 0) && (
              <Section title={config.roomTypesTitle}>
                <div className="grid gap-3 sm:grid-cols-2">
                  {item.roomTypes.map((room) => (
                    <div key={room.name} className="rounded-xl border border-mv-border-soft p-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-semibold text-mv-deep-navy">{room.name}</p>
                        {room.size && <p className="shrink-0 text-sm text-mv-journey-blue">{room.size}</p>}
                      </div>
                      {room.description && <p className="mt-1 text-sm text-muted-foreground">{room.description}</p>}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {item.itinerary.length > 0 && (
              <Section title={config.itineraryTitle}>
                <ol className="relative ml-2 border-l-2 border-mv-mist-blue">
                  {item.itinerary.map((stop, index) => (
                    <li key={stop.title} className="relative pb-6 pl-7 last:pb-0">
                      <span className="absolute top-0 -left-[13px] flex size-6 items-center justify-center rounded-full bg-mv-journey-blue text-xs font-bold text-white">
                        {index + 1}
                      </span>
                      <p className="font-semibold text-mv-deep-navy">{stop.title}</p>
                      {stop.description && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{stop.description}</p>}
                    </li>
                  ))}
                </ol>
                {config.kind === 'CRUISE' && (
                  <p className="mt-4 text-xs text-muted-foreground">
                    Lịch trình có thể đổi theo thời tiết và quy định của Ban quản lý vịnh. Minh Việt xác nhận lại khi báo giá.
                  </p>
                )}
              </Section>
            )}

            {hotel && <HotelLocation item={item} content={hotel} />}
            {hotel && <HotelPolicies spec={item.spec} content={hotel} />}
            {hotel && <HotelMeeting spec={item.spec} content={hotel} />}
            {hotel && <HotelHomestay item={item} content={hotel} />}

            {!hotel && (item.location.address || item.location.departure) && (
              <Section title={config.kind === 'CRUISE' ? 'Bến khởi hành' : 'Vị trí và di chuyển'}>
                <div className="space-y-3 rounded-xl bg-mv-ice-blue p-5 text-foreground/85">
                  {item.location.address && (
                    <p className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {item.location.address}</p>
                  )}
                  {item.location.departure && (
                    <p className="flex items-start gap-2.5"><Navigation className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {item.location.departure}</p>
                  )}
                  {item.location.mapUrl && (
                    <a href={item.location.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-mv-journey-blue hover:underline">
                      Xem bản đồ
                    </a>
                  )}
                </div>
              </Section>
            )}

            {item.sources.length > 0 && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Thông tin tổng hợp từ:{' '}
                {item.sources.map((source, index) => (
                  <span key={source.url}>
                    {index > 0 && ', '}
                    <a href={source.url} target="_blank" rel="nofollow noopener noreferrer" className="hover:underline">{source.label}</a>
                  </span>
                ))}
                . Thông số có thể thay đổi, Minh Việt xác nhận lại khi báo giá.
              </p>
            )}
          </div>

          <ShowroomQuoteCard name={item.name} noun={config.noun} />
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-mv-border-soft bg-mv-ice-blue py-14">
          <div className="container-mv">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy">
              {config.label} khác {area ? `ở ${area.name}` : ''}
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <ShowroomCard key={other.id} item={other} href={`${config.basePath}/${other.slug}`} areaName={area?.name} popularity={tagOf(other.slug)} />
              ))}
            </div>
          </div>
        </section>
      )}

      <ShowroomConsultationForm config={config} itemName={item.name} />
    </SiteChrome>
  )
}
