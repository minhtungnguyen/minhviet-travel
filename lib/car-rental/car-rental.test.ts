import { describe, expect, it } from 'vitest'
import { carRentalContentSchema } from '@/lib/car-rental/car-rental-content'
import { carRentalSeed } from '@/lib/car-rental/car-rental-seed'
import { heroRouteStops, normalizePlace, orientRoute, priceRange, routeMatches, routePlaces, routePrice, tripSummary } from '@/lib/car-rental/car-rental-utils'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const routes = carRentalSeed.routeBoard.routes
const byId = (id: string) => routes.find((r) => r.id === id)!

describe('Thuê xe content (brief mục 23)', () => {
  it('seed is valid and registered as CMS page car-rental', () => {
    expect(carRentalContentSchema.safeParse(carRentalSeed).success).toBe(true)
    expect(CMS_PAGES['car-rental'].path).toBe('/car-rental')
  })

  it('uses the car hotline, never partner contacts or brands', () => {
    expect(carRentalSeed.contact.hotline).toBe('0906 001 359')
    const all = JSON.stringify(carRentalSeed)
    for (const banned of [/rubi/i, /kasi/i, /đỗ thương/i, /0822/, /0986/, /272\.?505/, /ICC/, /decar/i, /9 phút/i]) {
      expect(all, String(banned)).not.toMatch(banned)
    }
  })

  it('route ids are unique and every price range is ordered', () => {
    expect(new Set(routes.map((r) => r.id)).size).toBe(routes.length)
    for (const r of routes) {
      if (r.priceMin !== undefined && r.priceMax !== undefined) expect(r.priceMin, r.id).toBeLessThanOrEqual(r.priceMax)
      if (r.twoSeatMin !== undefined && r.twoSeatMax !== undefined) expect(r.twoSeatMin, r.id).toBeLessThanOrEqual(r.twoSeatMax)
      if (r.mode === 'bao') expect(r.twoSeatMin, r.id).toBeUndefined()
    }
  })

  it('shows the selling prices agreed with the owner', () => {
    expect(routePrice(byId('ghep-hai-phong-ha-long'))).toEqual({ main: '300.000đ', twoSeats: '400.000đ' })
    expect(routePrice(byId('ghep-ha-noi-hai-phong'))).toEqual({ main: '450.000 – 500.000đ', twoSeats: '750.000đ' })
    expect(routePrice(byId('bao-ha-noi-hai-phong'))?.main).toBe('950.000 – 1.050.000đ')
    expect(carRentalSeed.airport.items.map((a) => a.price)).toEqual([1_250_000, 1_550_000, 2_050_000])
    expect(carRentalSeed.selfDrive.dailyRates.map((r) => r.price)).toEqual([450_000, 550_000, 650_000])
    expect(carRentalSeed.selfDrive.longRates.map((r) => r.price)).toEqual([2_850_000, 5_050_000, 7_050_000, 9_050_000])
    // Delivery fees are not marked up.
    expect(carRentalSeed.selfDrive.delivery.map((d) => d.value)).toEqual(['100.000đ', '200.000đ'])
  })

  it('groups without partner prices say Liên hệ báo giá', () => {
    for (const seats of [29, 35, 45]) {
      expect(carRentalSeed.vehicles.items.find((v) => v.seats === seats)?.priceBasis).toBe('Liên hệ báo giá')
    }
  })

  it('anything not certain says Liên hệ báo giá and stores no price (owner 07/12/2026)', () => {
    for (const id of [
      'bao-hai-phong-ha-long',
      'bao-ha-noi-hai-ha-mong-cai',
      'bao-ha-noi-dong-trieu-uong-bi',
      'bao-nam-dinh-ha-noi',
      'bao-ha-long-mong-cai',
      'bao-ha-long-thai-binh',
    ]) {
      expect(routePrice(byId(id)), id).toBeNull()
      expect(byId(id).priceMin, id).toBeUndefined()
    }
    expect(JSON.stringify(carRentalSeed.selfDrive.specs)).not.toMatch(/800đ|50 km/)
  })

  it('an unconfirmed price is never shown', () => {
    expect(routePrice({ ...byId('ghep-ha-noi-hai-phong'), priceConfirmed: false })).toBeNull()
    expect(routePrice({ ...byId('ghep-ha-noi-hai-phong'), priceMin: undefined, priceMax: undefined })).toBeNull()
  })

  it('no policy is published until agreed with partners', () => {
    expect(carRentalSeed.policies.items.every((p) => !p.show)).toBe(true)
  })
})

describe('route search', () => {
  it('matches without accents, both ways, and partial names', () => {
    expect(normalizePlace('Hải Phòng')).toBe('hai phong')
    expect(routeMatches(byId('bao-ha-noi-hai-phong'), 'hai phong', 'ha noi')).toBe(true)
    expect(routeMatches(byId('bao-ha-long-mong-cai'), 'Móng Cái', 'Hạ Long')).toBe(false) // one-way
    expect(routeMatches(byId('ghep-ha-noi-hai-ha-mong-cai'), 'Hà Nội', 'Móng Cái')).toBe(true)
    expect(routeMatches(byId('ghep-ha-noi-ha-long'), '', '')).toBe(true)
    expect(routeMatches(byId('ghep-ha-noi-ha-long'), 'Đà Nẵng', '')).toBe(false)
  })

  it('keeps the direction the visitor typed', () => {
    expect(orientRoute(byId('ghep-ha-noi-hai-phong'), 'hai phong', 'ha noi')).toEqual({ from: 'Hải Phòng', to: 'Hà Nội' })
    expect(orientRoute(byId('ghep-ha-noi-hai-phong'), '', '')).toEqual({ from: 'Hà Nội', to: 'Hải Phòng' })
    expect(orientRoute(byId('bao-ha-long-mong-cai'), 'Móng Cái', '')).toEqual({ from: 'Hạ Long', to: 'Móng Cái' })
  })

  it('lists each place once', () => {
    const places = routePlaces(routes)
    expect(places).toContain('Hà Nội')
    expect(new Set(places.map(normalizePlace)).size).toBe(places.length)
  })

  it('price ranges and trip summary read in Vietnamese', () => {
    expect(priceRange(300000)).toBe('300.000đ')
    expect(priceRange()).toBeNull()
    const summary = tripSummary(
      { mode: 'bao', from: 'Hà Nội', to: 'Hải Phòng', date: '2026-12-24', time: '07:30', passengers: '4', luggage: '3 vali', vehicle: 'Xe 7 – 8 chỗ', days: '', picked: '' },
      'Bao xe',
    )
    expect(summary).toBe('Hình thức: Bao xe | Điểm đón: Hà Nội | Điểm đến: Hải Phòng | Ngày giờ đi: 24/12/2026 lúc 07:30 | Số khách: 4 | Hành lý: 3 vali | Loại xe mong muốn: Xe 7 – 8 chỗ')
  })
})

describe('heroRouteStops', () => {
  it('orders the hero stops west to east regardless of route-list order', () => {
    expect(heroRouteStops(['Hải Phòng', 'Hạ Long', 'Hà Nội', 'Cẩm Phả', 'Vân Đồn', 'Nam Định'])).toEqual([
      'Hà Nội',
      'Hải Phòng',
      'Hạ Long',
      'Cẩm Phả',
    ])
  })
  it('keeps the CMS spelling and skips places that are not on the corridor', () => {
    expect(heroRouteStops(['ha long', 'Thái Bình', 'HÀ NỘI'])).toEqual(['HÀ NỘI', 'ha long'])
  })
  it('falls back to the route list when fewer than two corridor places exist', () => {
    expect(heroRouteStops(['Đà Nẵng', 'Huế', 'Hà Nội'])).toEqual(['Đà Nẵng', 'Huế', 'Hà Nội'])
  })
})
