import { describe, expect, it, vi } from 'vitest'
import type { AiPickup, AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { buildCorpus, checkPickups, timeInQuote, toImportTour, type CheckOptions, type ImportFlag } from '@/lib/ai-import/group-tours/checks'
import { EMPTY_AI_PICKUP, matchArea, matchPlace, normalizeClock, resolvePickups } from '@/lib/ai-import/group-tours/pickups'
import { importPickups } from '@/lib/ai-import/group-tours/pickup-import'
import { pickupInputSchema } from '@/lib/group-tour-pickups/schema'
import { importTourSchema } from '@/lib/group-tours/import-format'

const FILE = `01/01/2027 | Từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ
05:00 – 06:30 xe đón khách tại Hà Nội
21h30 đêm hôm trước đón tại Nhà hát lớn, Hải Phòng
Khách đón tại Móng Cái giảm 300k`
const pickup = (p: Partial<AiPickup>): AiPickup => ({ ...EMPTY_AI_PICKUP, quote: '05:00 – 06:30 xe đón khách tại Hà Nội', ...p })
const departure = (priceAdult: number | null, date = '2027-01-01') => ({
  departureDate: date, returnDate: null, yearAssumed: false, priceAdult, priceChild: null, priceChildNote: null, priceInfant: null, priceInfantNote: null,
  singleSupplement: null, seatsTotal: null, status: 'OPEN' as const, note: null, dateQuote: '01/01/2027', priceQuote: null,
})
const tour = (over: Partial<AiTour>): AiTour => ({
  market: 'DOMESTIC', code: null, name: 'Bái Đính – Tràng An 2N1Đ', route: null, summary: 'Hai ngày ở Ninh Bình, đi xe từ Hải Phòng và Hà Nội.', durationDays: 2, durationNights: 1,
  departureCities: ['Hải Phòng'], region: 'Miền Bắc', countries: ['Việt Nam'], destinations: ['Ninh Bình'], themes: [], transportModes: ['BUS'], carrier: null, transportLegs: [], transportNote: null,
  hotelStarsMin: null, hotelStarsMax: null, hotelNote: null, groupSizeNote: null, singleSupplementNote: null, highlights: [], itinerary: [], includes: [], excludes: [], childPolicy: [], notes: [],
  cancellationPolicy: [], departures: [departure(2_750_000)], recurrence: null, priceOptions: [], priceKind: 'RETAIL', supplierMentions: [], uncertainties: [], ...over,
})
const full = 'Từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ'
const HP = pickup({ area: 'Hải Phòng', place: 'Nhà hát lớn', timeMode: 'EXACT', time: '21:30', nightBefore: true, adjustType: 'NONE', priceAdult: 2_990_000, priceQuote: full, quote: '21h30 đêm hôm trước đón tại Nhà hát lớn, Hải Phòng' })
const HN = pickup({ area: 'Hà Nội', timeMode: 'APPROX', time: '05:00', timeTo: '06:30', adjustType: 'NONE', priceAdult: 2_750_000, priceQuote: full })
const CATALOGUE = {
  areas: [{ id: 'hp', name: 'Hải Phòng' }, { id: 'hn', name: 'Hà Nội' }, { id: 'hcm', name: 'TP. Hồ Chí Minh' }],
  places: [{ id: 'opera', areaId: 'hp', name: 'Nhà hát lớn Hải Phòng' }, { id: 'bus', areaId: 'hp', name: 'Bến xe Vĩnh Niệm' }],
}
const OPTIONS: CheckOptions = { markup: { mode: 'none' }, hiddenNames: [], today: '2026-12-27', jobRef: 'việc 1', fileNames: ['a.docx'], pickupCatalogue: CATALOGUE }
const flagsOf = (t: AiTour, options = OPTIONS) => {
  const flags: ImportFlag[] = []
  checkPickups(t, 0, buildCorpus([{ name: 'a.docx', kind: 'docx', text: FILE }]), options, flags)
  return flags
}

describe('resolvePickups', () => {
  it('works out the difference from full prices, whichever point the tour price belongs to', () => {
    const [hp, hn] = resolvePickups(tour({ childPercent: 70, pickups: [HP, HN] }))
    expect(hp).toMatchObject({ adjustType: 'SURCHARGE', amountAdult: 240_000, amountChild: 168_000, dayOffset: -1, time: '21:30' })
    expect(hn).toMatchObject({ adjustType: 'NONE', amountAdult: undefined, timeMode: 'APPROX', timeTo: '06:30' })
    const [hp2, hn2] = resolvePickups(tour({ departures: [departure(2_990_000)], pickups: [HP, HN] }))
    expect(hp2.adjustType).toBe('NONE')
    expect(hn2).toMatchObject({ adjustType: 'DISCOUNT', amountAdult: 240_000, amountChild: undefined })
  })
  it('never guesses when the tour has several prices and none matches', () => {
    const [p] = resolvePickups(tour({ departures: [departure(1_000_000), departure(2_000_000, '2027-02-01')], pickups: [HP] }))
    expect(p).toMatchObject({ adjustType: 'CONTACT', amountAdult: undefined })
    expect(p.problems[0].kind).toBe('wrong')
  })
  it('gives points that the save schema accepts, even from a poor reading', () => {
    const poor = pickup({ area: 'Hải Dương', timeMode: 'EXACT', time: 'sáng sớm', adjustType: 'SURCHARGE', amountAdult: null })
    for (const p of resolvePickups(tour({ pickups: [HP, HN, poor] }))) {
      expect(pickupInputSchema.safeParse({ ...p, areaId: '00000000-0000-4000-8000-000000000001' }).success).toBe(true)
    }
    expect(resolvePickups(tour({ pickups: [poor] }))[0]).toMatchObject({ timeMode: 'CONTACT', adjustType: 'CONTACT' })
  })
  it('reads times the way suppliers write them', () => {
    expect(['4h30', '04:30', '22h', '4 giờ 30', '25:00', 'sáng'].map(normalizeClock)).toEqual(['04:30', '04:30', '22:00', '04:30', undefined, undefined])
    expect(timeInQuote('04:30', '4h30 đón')).toBe(true)
    expect(timeInQuote('22:00', 'đón lúc 22h tối')).toBe(true)
    expect(timeInQuote('22:00', 'đón lúc 22h30')).toBe(false)
    expect(timeInQuote('04:30', 'đón lúc 14h30')).toBe(false)
  })
})

describe('matching with the catalogue', () => {
  it('finds areas and places written in another way, and never picks between two', () => {
    expect(matchArea('TP Hải Phòng', CATALOGUE)?.id).toBe('hp')
    expect(matchArea('Sài Gòn', CATALOGUE)?.id).toBe('hcm')
    expect(matchArea('Hưng Yên', CATALOGUE)).toBeUndefined()
    expect(matchPlace('Nhà hát lớn', 'hp', CATALOGUE)?.id).toBe('opera')
    expect(matchPlace('Bến xe', 'hp', CATALOGUE)).toBeUndefined()
    expect(matchPlace('Nhà hát lớn', 'hn', CATALOGUE)).toBeUndefined()
  })
})

describe('checkPickups', () => {
  it('has nothing to ask when the file and the tour price agree', () => {
    expect(flagsOf(tour({ pickups: [HP, HN] })).filter((f) => f.level !== 'info')).toEqual([])
  })
  it('stops a discount that would be taken twice', () => {
    const wrong = flagsOf(tour({ pickups: [{ ...HP, priceAdult: null }, { ...HN, priceAdult: null, adjustType: 'DISCOUNT', amountAdult: 240_000 }] }))
    expect(wrong.filter((f) => f.kind === 'wrong').map((f) => f.message).join()).toContain('khách trả 2.510.000đ')
    expect(wrong.some((f) => f.message.includes('Số tiền 240.000đ không thấy'))).toBe(true)
  })
  it('checks quotes, new names and "300k"', () => {
    const mc = pickup({ area: 'Móng Cái', kind: 'BORDER', adjustType: 'DISCOUNT', amountAdult: 300_000, quote: 'Khách đón tại Móng Cái giảm 300k', priceQuote: 'Khách đón tại Móng Cái giảm 300k' })
    const flags = flagsOf(tour({ pickups: [HN, mc] }))
    expect(flags.filter((f) => f.level === 'red')).toEqual([])
    expect(flags.some((f) => f.message.includes('"Móng Cái" chưa có trong danh mục'))).toBe(true)
    expect(flagsOf(tour({ pickups: [{ ...HN, quote: 'Đón tại Hồ Gươm' }] })).some((f) => f.kind === 'wrong')).toBe(true)
  })
  it('says nothing about jobs read before pickup points existed, and keeps the import file unchanged', () => {
    expect(flagsOf(tour({}))).toEqual([])
    expect(flagsOf(tour({ pickups: [] }))).toMatchObject([{ level: 'info' }])
    const raw = toImportTour(tour({ pickups: [HP] }), OPTIONS)
    expect(raw).not.toHaveProperty('pickups')
    expect(importTourSchema.safeParse(raw).success).toBe(true)
  })
})

describe('importPickups', () => {
  const actor = {} as never
  const setup = (existing: unknown[] = [], ready = true) => {
    const stored: unknown[] = [...existing]
    const service = {
      saveArea: vi.fn(async () => 'new-area'),
      savePlace: vi.fn(async () => 'new-place'),
      saveForTour: vi.fn(async (_a: unknown, _t: string, list: unknown) => void stored.push(...(list as unknown[]))),
    }
    const repository = { catalogue: vi.fn(async () => (ready ? CATALOGUE : null)), listForTour: vi.fn(async () => [...stored]) }
    return { service, repository, run: (t: AiTour) => importPickups({ service, repository } as never, actor, 'w', 't', t, 'r') }
  }
  it('uses the catalogue and adds what is missing once', async () => {
    const s = setup()
    const hd = pickup({ area: 'Hải Dương', place: 'Nút giao cao tốc' })
    const result = await s.run(tour({ pickups: [HP, hd, { ...hd, place: null }] }))
    expect(result).toMatchObject({ status: 'saved', expected: 3, saved: 3 })
    expect(s.service.saveArea).toHaveBeenCalledTimes(1)
    expect(s.service.savePlace).toHaveBeenCalledTimes(1)
    expect((s.service.saveForTour.mock.calls[0][2] as { areaId: string; placeId?: string }[]).map((p) => [p.areaId, p.placeId])).toEqual([['hp', 'opera'], ['new-area', 'new-place'], ['new-area', undefined]])
  })
  it('never overwrites points typed by staff, and copes with a database without the tables', async () => {
    const kept = setup([{ id: 'x' }])
    expect(await kept.run(tour({ pickups: [HP] }))).toMatchObject({ status: 'kept' })
    expect(kept.service.saveForTour).not.toHaveBeenCalled()
    expect(await setup([], false).run(tour({ pickups: [HP] }))).toMatchObject({ status: 'not_ready' })
  })
})
