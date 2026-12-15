import Link from 'next/link'
import { BedDouble, Check, Maximize2, Users, Eye, Utensils, Waves, Star, MapPin, Navigation } from 'lucide-react'
import {
  AMENITY_LABELS,
  BEACH_ACCESS_LABELS,
  BREAKFAST_LABELS,
  CHILD_AGE_BASIS_LABELS,
  POOL_KIND_LABELS,
  ROOM_VIEW_LABELS,
  SUITABLE_FOR_LABELS,
  propertyLabel,
  roomSizeLabel,
  specTiles,
  visibleStars,
  type HotelRoom,
  type HotelSpec,
} from '@/lib/showroom/hotel-spec'
import type { HotelSpecContent } from '@/lib/showroom/hotel-spec-content'
import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'

/**
 * Public blocks of the hotel spec card (design 15/12/2026 §4–6). Server
 * components; every block hides itself when it has no data, and nothing
 * here can show a price (the spec has no price field and the save rejects
 * amounts of money).
 */

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{children}</h2>
}

/** "Resort · ★★★★★ 5 sao" badge + "phù hợp cho" chips under the breadcrumb. */
export function HotelHeadBadges({ item, fallbackLabel }: { item: ShowroomItem; fallbackLabel?: string }) {
  const type = propertyLabel({ propertyType: item.propertyType, starRating: null })
  const stars = visibleStars(item)
  const label = type || stars ? null : fallbackLabel
  return (
    <>
      {(type || stars) && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-[#8a6420]">
          {type}
          {stars && (
            <>
              {type && <span aria-hidden>·</span>}
              <span className="inline-flex text-gold" aria-hidden>
                {Array.from({ length: stars }, (_, i) => (
                  <Star key={i} className="size-3 fill-current" />
                ))}
              </span>
              {stars} sao
            </>
          )}
        </span>
      )}
      {label && <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-[#8a6420]">{label}</span>}
      {item.spec.suitableFor.map((key) => (
        <span key={key} className="rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-mv-journey-blue ring-1 ring-sky-100">
          {SUITABLE_FOR_LABELS[key]}
        </span>
      ))}
    </>
  )
}

export function HotelSpecTiles({ item, content }: { item: ShowroomItem; content: HotelSpecContent }) {
  const tiles = specTiles(item, item.spec, content.tiles)
  if (tiles.length === 0) return null
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="hotel-spec-tiles">
      {tiles.map((tile) => (
        <div key={tile.key} className="rounded-xl border border-mv-border-soft bg-mv-ice-blue/60 p-4">
          <dt className="text-xs text-muted-foreground">{tile.label}</dt>
          <dd className="mt-1 font-semibold leading-snug text-mv-deep-navy">{tile.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function HotelHighlights({ spec, content }: { spec: HotelSpec; content: HotelSpecContent }) {
  if (spec.highlights.length === 0) return null
  return (
    <section>
      <Title>{content.sections.why}</Title>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {spec.highlights.map((h) => (
          <div key={h.title} className="rounded-xl bg-amber-50/70 p-4 ring-1 ring-amber-100">
            <p className="font-semibold text-mv-deep-navy">{h.title}</p>
            {h.text && <p className="mt-1 text-sm text-foreground/75">{h.text}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}

function roomFeatures(room: HotelRoom) {
  return [
    room.view ? ROOM_VIEW_LABELS[room.view] : null,
    room.balcony ? 'Ban công' : null,
    room.bathtub ? 'Bồn tắm' : null,
    room.connecting ? 'Phòng thông nhau' : null,
    room.extraBed === true ? 'Kê thêm giường được' : room.extraBed === false ? 'Không kê thêm giường' : null,
    room.sharedBathroom ? 'Phòng tắm chung' : null,
  ].filter(Boolean) as string[]
}

export function HotelRooms({ spec, content }: { spec: HotelSpec; content: HotelSpecContent }) {
  if (spec.rooms.length === 0 && spec.roomIncludes.length === 0) return null
  return (
    <section id="hang-phong" className="scroll-mt-36">
      <Title>{content.sections.rooms}</Title>
      {spec.rooms.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {spec.rooms.map((room) => {
            const size = roomSizeLabel(room)
            const features = roomFeatures(room)
            return (
              <article key={room.name} className="rounded-2xl border border-mv-border-soft bg-white p-5 shadow-sm">
                <h3 className="font-display text-lg font-bold text-mv-deep-navy">{room.name}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-foreground/80">
                  {(size || room.beds) && (
                    <li className="flex flex-wrap gap-x-4 gap-y-1">
                      {size && <span className="inline-flex items-center gap-1.5"><Maximize2 className="size-3.5 text-mv-journey-blue" /> {size}</span>}
                      {room.beds && <span className="inline-flex items-center gap-1.5"><BedDouble className="size-3.5 text-mv-journey-blue" /> {room.beds}</span>}
                    </li>
                  )}
                  {room.occupancy.length > 0 && (
                    <li className="inline-flex items-start gap-1.5">
                      <Users className="mt-0.5 size-3.5 shrink-0 text-mv-journey-blue" />
                      <span>
                        Tối đa {room.occupancy.join(' hoặc ')}
                        {room.maxChildAge !== undefined && ` (trẻ em đến ${room.maxChildAge} tuổi)`}
                      </span>
                    </li>
                  )}
                  {features.length > 0 && (
                    <li className="inline-flex items-start gap-1.5">
                      <Eye className="mt-0.5 size-3.5 shrink-0 text-mv-journey-blue" /> {features.join(' · ')}
                    </li>
                  )}
                </ul>
                {room.note && <p className="mt-2 text-sm text-muted-foreground">{room.note}</p>}
                {room.suitableFor && <p className="mt-3 text-sm font-medium text-emerald-700">Hợp: {room.suitableFor}</p>}
              </article>
            )
          })}
        </div>
      )}
      {spec.roomIncludes.length > 0 && (
        <div className="mt-5 rounded-xl bg-emerald-50/70 p-5 ring-1 ring-emerald-100">
          <p className="font-semibold text-mv-deep-navy">{content.sections.includes}</p>
          <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm text-foreground/85 sm:grid-cols-2">
            {spec.roomIncludes.map((entry) => (
              <li key={entry} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {entry}</li>
            ))}
          </ul>
        </div>
      )}
      {content.notes.roomsFooter && <p className="mt-3 text-xs text-muted-foreground">{content.notes.roomsFooter}</p>}
    </section>
  )
}

function Box({ icon, title, list }: { icon: React.ReactNode; title: string; list: string[] }) {
  return (
    <div className="rounded-2xl bg-mv-ice-blue p-5">
      <h3 className="flex items-center gap-2 font-display text-lg font-bold text-mv-deep-navy">{icon} {title}</h3>
      <ul className="mt-3 space-y-1.5 text-sm text-foreground/85">
        {list.map((entry) => (
          <li key={entry} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {entry}</li>
        ))}
      </ul>
    </div>
  )
}

export function HotelDiningAndPools({ spec, content }: { spec: HotelSpec; content: HotelSpecContent }) {
  const dining = [
    spec.breakfast ? `Ăn sáng: ${BREAKFAST_LABELS[spec.breakfast]}` : null,
    ...spec.outlets.map((o) => (o.cuisine ? `${o.name} (${o.cuisine})` : o.name)),
    spec.eventsCatering.length ? `Nhận đặt: ${spec.eventsCatering.join(', ')}` : null,
  ].filter(Boolean) as string[]
  const leisure = [
    ...spec.pools.map((p) => `Hồ bơi ${POOL_KIND_LABELS[p.kind].toLowerCase()}${p.sizeM2 ? ` ${p.sizeM2.toLocaleString('vi-VN')} m²` : ''}${p.note ? `, ${p.note}` : ''}`),
    spec.beachAccess && spec.beachAccess !== 'NONE' ? BEACH_ACCESS_LABELS[spec.beachAccess] : null,
    ...spec.amenityKeys.map((key) => AMENITY_LABELS[key]),
  ].filter(Boolean) as string[]
  if (dining.length === 0 && leisure.length === 0) return null
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {dining.length > 0 && <Box icon={<Utensils className="size-5 text-orange-500" />} title={content.sections.dining} list={dining} />}
      {leisure.length > 0 && <Box icon={<Waves className="size-5 text-sky-500" />} title={content.sections.pools} list={leisure} />}
    </div>
  )
}

export function HotelLocation({ item, content }: { item: ShowroomItem; content: HotelSpecContent }) {
  const { location, spec } = item
  if (!location.address && !location.departure && spec.distances.length === 0) return null
  return (
    <section>
      <Title>{content.sections.location}</Title>
      <div className="mt-5 space-y-3 text-foreground/85">
        {location.address && (
          <p className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {location.address}</p>
        )}
        {location.departure && (
          <p className="flex items-start gap-2.5"><Navigation className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" /> {location.departure}</p>
        )}
        {location.mapUrl && (
          <a href={location.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-mv-journey-blue hover:underline">
            Xem bản đồ
          </a>
        )}
      </div>
      {spec.distances.length > 0 && (
        <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
          {spec.distances.map((d) => (
            <div key={d.place} className="flex items-baseline justify-between gap-3 border-b border-mv-border-soft py-2.5 text-sm">
              <dt className="text-foreground/80">{d.place}</dt>
              <dd className="shrink-0 font-semibold text-mv-deep-navy">{d.distance}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

export function HotelPolicies({ spec, content }: { spec: HotelSpec; content: HotelSpecContent }) {
  const p = spec.policies
  const children =
    p.childBands.length > 0
      ? [
          p.childBands.map((b) => `${b.toAge === undefined ? `Từ ${b.fromAge} tuổi` : b.fromAge === 0 ? `Dưới ${b.toAge + 1} tuổi` : `${b.fromAge}–${b.toAge} tuổi`}: ${b.rule}`).join('. '),
          p.childAgeBasis ? CHILD_AGE_BASIS_LABELS[p.childAgeBasis] : null,
          content.notes.childFallback || null,
        ]
          .filter(Boolean)
          .join('. ')
          .replace(/\.\./g, '.')
      : null
  const rows = [
    ['Nhận phòng', p.checkIn ? `Từ ${p.checkIn}.` : null],
    ['Trả phòng', p.checkOut ? `Trước ${p.checkOut}.` : null],
    ['Nhận sớm, trả muộn', p.earlyLate],
    ['Trẻ em', children],
    ['Kê thêm giường', p.extraBed],
    ['Hủy, đổi phòng', p.cancellation],
    ['Giấy tờ', p.documents],
    ['Thú cưng', p.pets],
    ['Hút thuốc', p.smoking],
    ['Dịp lễ', p.holidayNote],
  ].filter((row): row is [string, string] => Boolean(row[1]))
  if (rows.length === 0) return null
  if (!p.cancellation && content.notes.cancellationFallback) rows.splice(Math.min(rows.length, 5), 0, ['Hủy, đổi phòng', content.notes.cancellationFallback])
  return (
    <section>
      <Title>{content.sections.policies}</Title>
      <dl className="mt-5 overflow-hidden rounded-xl border border-mv-border-soft text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[8.5rem_1fr] border-b border-mv-border-soft last:border-b-0 sm:grid-cols-[11rem_1fr]">
            <dt className="bg-mv-ice-blue/60 px-4 py-3 font-semibold text-mv-deep-navy">{label}</dt>
            <dd className="px-4 py-3 text-foreground/80">{value}</dd>
          </div>
        ))}
      </dl>
      {content.notes.policyFooter && <p className="mt-3 text-xs text-muted-foreground">{content.notes.policyFooter}</p>}
    </section>
  )
}

export function HotelMeeting({ spec, content }: { spec: HotelSpec; content: HotelSpecContent }) {
  if (spec.meetingRooms.length === 0 && !spec.teamBuilding) return null
  const n = (value?: number) => (value ? value.toLocaleString('vi-VN') : '—')
  return (
    <section>
      <Title>{content.sections.meeting}</Title>
      {spec.meetingRooms.length > 0 && (
        <div className="mt-5 overflow-x-auto rounded-xl border border-mv-border-soft">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-mv-deep-navy text-left text-white">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Phòng</th>
                <th className="px-3 py-2.5 font-semibold">Diện tích</th>
                <th className="px-3 py-2.5 font-semibold">Rạp hát</th>
                <th className="px-3 py-2.5 font-semibold">Lớp học</th>
                <th className="px-3 py-2.5 font-semibold">Bàn tròn</th>
                <th className="px-3 py-2.5 font-semibold">Chữ U</th>
              </tr>
            </thead>
            <tbody>
              {spec.meetingRooms.map((room) => (
                <tr key={room.name} className="border-t border-mv-border-soft">
                  <td className="px-3 py-2.5 text-mv-deep-navy">{room.name}{room.outdoor ? ' (ngoài trời)' : ''}</td>
                  <td className="px-3 py-2.5">{room.areaM2 ? `${room.areaM2.toLocaleString('vi-VN')} m²` : '—'}</td>
                  <td className="px-3 py-2.5">{n(room.theater)}</td>
                  <td className="px-3 py-2.5">{n(room.classroom)}</td>
                  <td className="px-3 py-2.5">{n(room.banquet)}</td>
                  <td className="px-3 py-2.5">{n(room.ushape)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {spec.teamBuilding && <p className="mt-3 text-sm text-foreground/80">{spec.teamBuilding}</p>}
      {content.notes.meetingFooter && (
        <p className="mt-3 text-xs text-muted-foreground">
          <Link href="/mice" className="hover:underline">{content.notes.meetingFooter}</Link>
        </p>
      )}
    </section>
  )
}

export function HotelHomestay({ item, content }: { item: ShowroomItem; content: HotelSpecContent }) {
  const { spec } = item
  if (item.propertyType !== 'HOMESTAY' || (!spec.hostOnSite && !spec.experiences)) return null
  return (
    <section>
      <Title>{content.sections.homestay}</Title>
      <div className="mt-5 space-y-2 rounded-xl bg-amber-50/70 p-5 text-foreground/85 ring-1 ring-amber-100">
        {spec.hostOnSite && <p className="font-semibold text-mv-deep-navy">Chủ nhà ở cùng, hỗ trợ khách tại chỗ.</p>}
        {spec.experiences && <p>{spec.experiences}</p>}
      </div>
    </section>
  )
}
