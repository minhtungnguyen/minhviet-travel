import {
  hotelSpecSchema,
  type BeachAccess,
  type BreakfastKind,
  type ChildAgeBasis,
  type HotelSpec,
  type PoolKind,
  type RoomView,
  type StandardAmenity,
  type SuitableFor,
} from '@/lib/showroom/hotel-spec'

/**
 * Admin form state for the hotel spec: strings while typing, turned into
 * the `HotelSpec` shape on save. Short lists stay "one per line" text like
 * the rest of the showroom form; rooms, pools and meeting rooms are rows.
 */

export type Tri = '' | 'yes' | 'no'

export interface RoomRow {
  key: string
  name: string
  sizeMin: string
  sizeMax: string
  beds: string
  occupancy: string
  maxChildAge: string
  view: '' | RoomView
  extraBed: Tri
  balcony: Tri
  bathtub: Tri
  connecting: Tri
  sharedBathroom: Tri
  count: string
  suitableFor: string
  note: string
}

export interface PoolRow {
  key: string
  kind: PoolKind
  sizeM2: string
  note: string
}

export interface MeetingRow {
  key: string
  name: string
  areaM2: string
  theater: string
  classroom: string
  banquet: string
  ushape: string
  outdoor: boolean
}

export interface HotelSpecForm {
  brand: string
  totalRooms: string
  buildingNote: string
  openedYear: string
  renovatedYear: string
  highlights: string
  beachAccess: '' | BeachAccess
  distances: string
  rooms: RoomRow[]
  roomIncludes: string
  breakfast: '' | BreakfastKind
  outlets: string
  eventsCatering: string
  pools: PoolRow[]
  amenityKeys: StandardAmenity[]
  checkIn: string
  checkOut: string
  earlyLate: string
  childAgeBasis: '' | ChildAgeBasis
  childBands: string
  extraBed: string
  cancellation: string
  documents: string
  pets: string
  smoking: string
  holidayNote: string
  meetingRooms: MeetingRow[]
  teamBuilding: string
  suitableFor: SuitableFor[]
  hostOnSite: boolean
  experiences: string
}

let seq = 0
export const rowKey = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`

const lines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
const cols = (line: string) => line.split('|').map((part) => part.trim())
const opt = (value: string | undefined) => (value && value.trim() ? value.trim() : undefined)
const num = (value: string) => {
  const cleaned = value.replace(/\s/g, '').replace(',', '.')
  if (!cleaned) return undefined
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : undefined
}
const int = (value: string) => {
  const parsed = num(value.replace(/\./g, ''))
  return parsed === undefined ? undefined : Math.round(parsed)
}
const tri = (value: Tri) => (value === 'yes' ? true : value === 'no' ? false : undefined)
const fromTri = (value: boolean | undefined): Tri => (value === true ? 'yes' : value === false ? 'no' : '')
const str = (value: number | undefined) => (value === undefined ? '' : String(value))

export function emptyRoomRow(): RoomRow {
  return {
    key: rowKey(),
    name: '',
    sizeMin: '',
    sizeMax: '',
    beds: '',
    occupancy: '',
    maxChildAge: '',
    view: '',
    extraBed: '',
    balcony: '',
    bathtub: '',
    connecting: '',
    sharedBathroom: '',
    count: '',
    suitableFor: '',
    note: '',
  }
}
export const emptyPoolRow = (): PoolRow => ({ key: rowKey(), kind: 'OUTDOOR', sizeM2: '', note: '' })
export const emptyMeetingRow = (): MeetingRow => ({
  key: rowKey(),
  name: '',
  areaM2: '',
  theater: '',
  classroom: '',
  banquet: '',
  ushape: '',
  outdoor: false,
})

/** "0-5 | Miễn phí ngủ chung" or "12+ | Như người lớn". */
function parseBand(line: string) {
  const [ages, ...rest] = cols(line)
  const rule = rest.join(' | ').trim()
  const match = /^(\d{1,2})\s*(?:[-–]\s*(\d{1,2})|\+)?$/.exec(ages.replace(/tuổi/i, '').trim())
  if (!match || !rule) return []
  return [{ fromAge: Number(match[1]), toAge: match[2] ? Number(match[2]) : undefined, rule }]
}

export function specToForm(spec: HotelSpec): HotelSpecForm {
  const p = spec.policies
  return {
    brand: spec.brand ?? '',
    totalRooms: str(spec.totalRooms),
    buildingNote: spec.buildingNote ?? '',
    openedYear: str(spec.openedYear),
    renovatedYear: str(spec.renovatedYear),
    highlights: spec.highlights.map((h) => (h.text ? `${h.title} | ${h.text}` : h.title)).join('\n'),
    beachAccess: spec.beachAccess ?? '',
    distances: spec.distances.map((d) => `${d.place} | ${d.distance}`).join('\n'),
    rooms: spec.rooms.map((room) => ({
      key: rowKey(),
      name: room.name,
      sizeMin: str(room.sizeMin),
      sizeMax: str(room.sizeMax),
      beds: room.beds ?? '',
      occupancy: room.occupancy.join('; '),
      maxChildAge: str(room.maxChildAge),
      view: room.view ?? '',
      extraBed: fromTri(room.extraBed),
      balcony: fromTri(room.balcony),
      bathtub: fromTri(room.bathtub),
      connecting: fromTri(room.connecting),
      sharedBathroom: fromTri(room.sharedBathroom),
      count: str(room.count),
      suitableFor: room.suitableFor ?? '',
      note: room.note ?? '',
    })),
    roomIncludes: spec.roomIncludes.join('\n'),
    breakfast: spec.breakfast ?? '',
    outlets: spec.outlets.map((o) => (o.cuisine ? `${o.name} | ${o.cuisine}` : o.name)).join('\n'),
    eventsCatering: spec.eventsCatering.join('\n'),
    pools: spec.pools.map((pool) => ({ key: rowKey(), kind: pool.kind, sizeM2: str(pool.sizeM2), note: pool.note ?? '' })),
    amenityKeys: [...spec.amenityKeys],
    checkIn: p.checkIn ?? '',
    checkOut: p.checkOut ?? '',
    earlyLate: p.earlyLate ?? '',
    childAgeBasis: p.childAgeBasis ?? '',
    childBands: p.childBands.map((b) => `${b.fromAge}${b.toAge === undefined ? '+' : `-${b.toAge}`} | ${b.rule}`).join('\n'),
    extraBed: p.extraBed ?? '',
    cancellation: p.cancellation ?? '',
    documents: p.documents ?? '',
    pets: p.pets ?? '',
    smoking: p.smoking ?? '',
    holidayNote: p.holidayNote ?? '',
    meetingRooms: spec.meetingRooms.map((room) => ({
      key: rowKey(),
      name: room.name,
      areaM2: str(room.areaM2),
      theater: str(room.theater),
      classroom: str(room.classroom),
      banquet: str(room.banquet),
      ushape: str(room.ushape),
      outdoor: room.outdoor ?? false,
    })),
    teamBuilding: spec.teamBuilding ?? '',
    suitableFor: [...spec.suitableFor],
    hostOnSite: spec.hostOnSite ?? false,
    experiences: spec.experiences ?? '',
  }
}

/** Form → plain object (not yet validated: the server parses it with `hotelSpecSchema`). */
export function formToSpecInput(f: HotelSpecForm) {
  return {
    brand: opt(f.brand),
    totalRooms: int(f.totalRooms),
    buildingNote: opt(f.buildingNote),
    openedYear: int(f.openedYear),
    renovatedYear: int(f.renovatedYear),
    highlights: lines(f.highlights).map((line) => {
      const [title, ...rest] = cols(line)
      return { title, text: opt(rest.join(' | ')) }
    }),
    beachAccess: f.beachAccess || undefined,
    distances: lines(f.distances).flatMap((line) => {
      const [place, distance] = cols(line)
      return place && distance ? [{ place, distance }] : []
    }),
    rooms: f.rooms
      .filter((room) => room.name.trim())
      .map((room) => ({
        name: room.name.trim(),
        sizeMin: num(room.sizeMin),
        sizeMax: num(room.sizeMax),
        beds: opt(room.beds),
        occupancy: room.occupancy
          .split(/[;\n]/)
          .map((entry) => entry.trim())
          .filter(Boolean),
        maxChildAge: int(room.maxChildAge),
        view: room.view || undefined,
        extraBed: tri(room.extraBed),
        balcony: tri(room.balcony),
        bathtub: tri(room.bathtub),
        connecting: tri(room.connecting),
        sharedBathroom: tri(room.sharedBathroom),
        count: int(room.count),
        suitableFor: opt(room.suitableFor),
        note: opt(room.note),
      })),
    roomIncludes: lines(f.roomIncludes),
    breakfast: f.breakfast || undefined,
    outlets: lines(f.outlets).map((line) => {
      const [name, cuisine] = cols(line)
      return { name, cuisine: opt(cuisine) }
    }),
    eventsCatering: lines(f.eventsCatering),
    pools: f.pools.map((pool) => ({ kind: pool.kind, sizeM2: num(pool.sizeM2), note: opt(pool.note) })),
    amenityKeys: f.amenityKeys,
    policies: {
      checkIn: opt(f.checkIn),
      checkOut: opt(f.checkOut),
      earlyLate: opt(f.earlyLate),
      childAgeBasis: f.childAgeBasis || undefined,
      childBands: lines(f.childBands).flatMap(parseBand),
      extraBed: opt(f.extraBed),
      cancellation: opt(f.cancellation),
      documents: opt(f.documents),
      pets: opt(f.pets),
      smoking: opt(f.smoking),
      holidayNote: opt(f.holidayNote),
    },
    meetingRooms: f.meetingRooms
      .filter((room) => room.name.trim())
      .map((room) => ({
        name: room.name.trim(),
        areaM2: num(room.areaM2),
        theater: int(room.theater),
        classroom: int(room.classroom),
        banquet: int(room.banquet),
        ushape: int(room.ushape),
        outdoor: room.outdoor || undefined,
      })),
    teamBuilding: opt(f.teamBuilding),
    suitableFor: f.suitableFor,
    hostOnSite: f.hostOnSite || undefined,
    experiences: opt(f.experiences),
  }
}

/** Client-side preview of what the server will accept (for live hints). */
export function formToSpec(f: HotelSpecForm) {
  return hotelSpecSchema.safeParse(formToSpecInput(f))
}
