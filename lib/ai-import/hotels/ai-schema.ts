import { z } from 'zod'

/**
 * What Claude returns when it reads hotel files (format minhviet.hotels.v1,
 * design §7, owner "đồng ý cả 4" 15/12/2026).
 *
 * Close to the hotel spec card (lib/showroom/hotel-spec.ts) but:
 *  - every key is present, "unknown" is null (or []);
 *  - every important number carries the exact sentence it came from
 *    (`quote`), so code can check it against the file;
 *  - choice fields are plain strings: code maps them to the spec's lists and
 *    flags an unknown value instead of failing the whole answer;
 *  - NO price anywhere: the model only says `priceTablesFound`;
 *  - `contractParty` = the company that signs / sells (to match the supplier
 *    list), `supplierMentions` = agent names, phones, e-mails to block.
 * The schema is written into the prompt (not enforced by the API) and
 * validated here with zod, like the tour schema.
 */

const t = z.string().nullable()
const n = z.number().nullable()
const b = z.boolean().nullable()

export const aiHotelRoomSchema = z.object({
  name: z.string(),
  sizeMin: n,
  sizeMax: n,
  beds: t,
  occupancy: z.array(z.string()),
  maxChildAge: n,
  extraBed: b,
  view: t,
  balcony: b,
  bathtub: b,
  connecting: b,
  count: n,
  note: t,
  quote: t,
})
export type AiHotelRoom = z.infer<typeof aiHotelRoomSchema>

export const aiHotelSchema = z.object({
  name: z.string(),
  nameQuote: t,
  propertyType: t,
  starRating: n,
  starQuote: t,
  brand: t,
  /** Province / area as written ("Sa Pa, Lào Cai", "Vân Đồn"). Staff pick the web area. */
  areaHint: t,
  address: t,
  transferNote: t,
  /** The hotel's own website if the file or page shows it (public). */
  officialWebsite: t,
  totalRooms: n,
  totalRoomsQuote: t,
  buildingNote: t,
  openedYear: n,
  renovatedYear: n,
  yearQuote: t,
  beachAccess: t,
  distances: z.array(z.object({ place: z.string(), distance: z.string(), quote: t })),
  rooms: z.array(aiHotelRoomSchema),
  roomIncludes: z.array(z.string()),
  breakfast: t,
  outlets: z.array(z.object({ name: z.string(), cuisine: t })),
  eventsCatering: z.array(z.string()),
  pools: z.array(z.object({ kind: z.string(), sizeM2: n, note: t, quote: t })),
  amenityKeys: z.array(z.string()),
  otherAmenities: z.array(z.string()),
  policies: z.object({
    checkIn: t,
    checkOut: t,
    checkQuote: t,
    earlyLate: t,
    childAgeBasis: t,
    childBands: z.array(z.object({ fromAge: z.number(), toAge: n, rule: z.string(), quote: t })),
    extraBed: t,
    cancellation: t,
    documents: t,
    pets: t,
    smoking: t,
  }),
  meetingRooms: z.array(
    z.object({ name: z.string(), areaM2: n, theater: n, classroom: n, banquet: n, ushape: n, outdoor: b, quote: t }),
  ),
  teamBuilding: t,
  suitableFor: z.array(z.string()),
  /** AI-written (owner Q4): shown "AI viết, cần duyệt". */
  tagline: t,
  summary: t,
  description: t,
  highlights: z.array(z.object({ title: z.string(), text: t })),
  /** The company that signs / sells this contract: matched to Nhà cung cấp. */
  contractParty: z.object({ name: z.string(), taxCode: t, quote: t }).nullable(),
  /** Validity of the TA file / promotion, YYYY-MM-DD (internal: expired file warning). */
  validFrom: t,
  validTo: t,
  validQuote: t,
  priceTablesFound: z.boolean(),
  /** Parts that are not lodging (onsen tickets, tours...): kept out of the hotel. */
  otherServices: z.array(z.string()),
  /** Agent / seller names, phones, e-mails, websites (blocked from public text). */
  supplierMentions: z.array(z.string()),
  /** Contradictions or things it could not read, one short Vietnamese sentence each. */
  uncertainties: z.array(z.string()),
})
export type AiHotel = z.infer<typeof aiHotelSchema>

export const HOTEL_IMPORT_FORMAT = 'minhviet.hotels.v1'

export const aiHotelExtractionSchema = z.object({
  format: z.literal(HOTEL_IMPORT_FORMAT).optional(),
  hotels: z.array(aiHotelSchema),
  fileNote: t,
})
export type AiHotelExtraction = z.infer<typeof aiHotelExtractionSchema>
