import { describe, expect, it } from 'vitest'
import { groupTourSchema, type GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import { changedOptions, findProducts, showroomEntry, suggestsPrivateTour, tourEntry } from '@/lib/sales-assistant/catalog'
import { assembleMessage, checkMessage, findDates, findMoney, isBlocked } from '@/lib/sales-assistant/message'
import { needSchema, type Need } from '@/lib/sales-assistant/model'
import { leadQuestion } from '@/lib/sales-assistant/lead-text'
import { medianReplyMinutes, waitText } from '@/lib/sales-assistant/reply-time'
import { rowToAdminLead } from '@/lib/leads/admin-leads'
import { maskCustomerText } from '@/lib/sales-assistant/privacy'
import { buildSuggestion, withoutNumbers } from '@/lib/sales-assistant/suggest'

const today = '2026-12-23'
const tour = (over: Partial<GroupTour>): GroupTour =>
  groupTourSchema.parse({ id: 'x', market: 'INTERNATIONAL', slug: 'quang-chau', name: 'Quảng Châu – Thâm Quyến', summary: 's', durationDays: 4, durationNights: 3, region: 'Đông Bắc Á', countries: ['Trung Quốc'], destinations: ['Quảng Châu', 'Thâm Quyến'], departureCities: ['Hải Phòng'], status: 'PUBLISHED', childPercent: 90, infantPercent: 30, internalNote: 'GIÁ VỐN 10 triệu', departures: [{ departureDate: '2027-02-06', priceAdult: 13_990_000 }, { departureDate: '2027-03-18', priceAdult: 11_990_000 }, { departureDate: '2027-02-08', priceAdult: 13_990_000, status: 'FULL' }], ...over })
const china = tour({})
const long = tour({ id: 'y', slug: 'bon-thanh', name: 'Quảng Châu – Chu Hải – Phật Sơn', durationDays: 5, durationNights: 4, departures: [{ departureDate: '2027-02-09', priceAdult: 14_990_000 }] as GroupTour['departures'] })
const sapa = tour({ id: 'z', market: 'DOMESTIC', slug: 'sapa', name: 'Sapa – Fansipan', region: 'Tây Bắc', countries: ['Việt Nam'], destinations: ['Sapa'], durationDays: 2, durationNights: 1, departures: [], recurrence: { pattern: 'WEEKLY', weekdays: [6], priceAdult: 2_350_000 } } as Partial<GroupTour>)
const entries = [china, long, sapa].map(tourEntry)
const need = (over: Record<string, unknown> = {}): Need => needSchema.parse({ destinations: ['Trung Quốc'], adults: 4, childAges: [5, 1], dateFrom: '2027-02-01', dateTo: '2027-02-14', budgetPerPerson: 15_000_000, ...over })

describe('hiding who the customer is', () => {
  it('masks phones, emails, papers and the known name, keeps prices and dates', () => {
    const out = maskCustomerText('Chị Nguyễn Thị Hoa, 0912.345.678 hoặc +84 912 345 678, hoa@gmail.com, CCCD 031234567890, HC C1234567. Đi 06/02/2027, tầm 14.990.000đ, 10.000.000 cũng được', ['Nguyễn Thị Hoa'])
    expect(out).toBe('Chị [tên khách], [số điện thoại] hoặc [số điện thoại], [email], CCCD [số điện thoại], HC [số giấy tờ]. Đi 06/02/2027, tầm 14.990.000đ, 10.000.000 cũng được')
  })
})

describe('starting from a lead', () => {
  it('keeps what they want and leaves out who they are', () => {
    const lead = rowToAdminLead({ id: '1', full_name: 'Trần Văn Bình', phone: '0912345678', email: 'binh@x.vn', source_url: 'https://www.minhviettravel.com/a', payload: { organization: 'Công ty Hoa Mai', message: 'Anh Trần Văn Bình hỏi tour Trung Quốc, gọi 0912345678', guestCount: 6 } })
    const q = leadQuestion(lead)
    expect(q).toContain('tour Trung Quốc')
    expect(q).toContain('6')
    for (const secret of ['Bình', '0912345678', 'binh@x.vn', 'Hoa Mai', 'https']) expect(q).not.toContain(secret)
  })
})

describe('reply time', () => {
  it('is the median of what was sent', () => {
    const at = (min: number) => ({ receivedAt: '2026-12-23T01:00:00Z', sentAt: new Date(Date.parse('2026-12-23T01:00:00Z') + min * 60_000).toISOString() })
    expect(medianReplyMinutes([at(10), at(5000), at(20), { receivedAt: '2026-12-23T01:00:00Z', sentAt: null }])).toBe(20)
    expect(medianReplyMinutes([])).toBeNull()
    expect([waitText(0), waitText(95), waitText(3000)]).toEqual(['1 phút', '1 giờ 35 phút', '2 ngày'])
  })
})

describe('reading the need', () => {
  it('turns a badly written field into unknown instead of failing', () => {
    const n = needSchema.parse({ adults: 'bốn', childAges: 'hai bé', dateFrom: 'Tết', kinds: ['group_tour', 'máy bay'], destinations: null })
    expect(n).toMatchObject({ adults: null, childAges: [], dateFrom: null, kinds: ['group_tour'], destinations: [], privateGroup: false })
  })
  it('points big or company groups to a tour of their own', () => {
    expect(suggestsPrivateTour(need({ adults: 20 }))).toBe(true)
    expect(suggestsPrivateTour(need({ privateGroup: true }))).toBe(true)
    expect(suggestsPrivateTour(need())).toBe(false)
  })
})

describe('finding products', () => {
  it('keeps to the place, the dates and what is still on sale', () => {
    const r = findProducts(entries, need(), today)
    expect(r.nothingFits).toBe(false)
    expect(r.candidates.map((c) => c.ref).sort()).toEqual(['group_tour:bon-thanh', 'group_tour:quang-chau'])
    const qc = r.candidates.find((c) => c.ref === 'group_tour:quang-chau')!
    // 08/02 is full, 18/03 is outside the wish
    expect(qc.offers.map((o) => o.date)).toEqual(['2027-02-06'])
    expect(qc.offers[0].prices).toEqual([
      { label: 'người lớn', amount: 13_990_000 },
      { label: 'trẻ em từ 2 đến dưới 12 tuổi', amount: 12_591_000 },
      { label: 'em bé dưới 2 tuổi', amount: 4_197_000 },
    ])
    expect(qc.offers[0].total).toEqual({ label: '4 người lớn, 2 trẻ em', amount: 4 * 13_990_000 + 12_591_000 + 4_197_000 })
  })
  it('ignores accents and does not match inside a word', () => {
    expect(findProducts(entries, need({ destinations: ['sa pa'] }), today).nothingFits).toBe(true)
    expect(findProducts(entries, need({ destinations: ['SAPA'], dateFrom: null, dateTo: null }), today).candidates[0].ref).toBe('group_tour:sapa')
    expect(findProducts(entries, need({ destinations: ['Quang Chau'] }), today).candidates).toHaveLength(2)
  })
  it('gives no total while an age is unknown', () => {
    expect(findProducts(entries, need({ childAges: [null] }), today).candidates[0].offers[0].total).toBeNull()
  })
  it('offers the nearest dates and says so when none fits', () => {
    const c = findProducts(entries, need({ dateFrom: '2027-04-01', dateTo: '2027-04-30' }), today).candidates.find((x) => x.ref === 'group_tour:quang-chau')!
    expect(c.offers.map((o) => o.date)).toContain('2027-03-18')
    expect(c.mismatches).toContain('Ngoài khoảng ngày khách muốn')
  })
  it('says when nothing is sold at that place', () => {
    const r = findProducts(entries, need({ destinations: ['Nhật Bản'], nearby: ['Trung Quốc'] }), today)
    expect(r.nothingFits).toBe(true)
    expect(r.candidates[0].mismatches).toContain('Khác điểm khách hỏi')
    expect(findProducts(entries, need({ destinations: ['Nhật Bản'] }), today)).toEqual({ nothingFits: true, candidates: [] })
  })
  it('computes the days of a weekly tour', () => {
    const c = findProducts(entries, need({ destinations: ['Sapa'], dateFrom: '2027-01-01', dateTo: '2027-01-20' }), today).candidates[0]
    expect(c.offers.map((o) => o.date)).toEqual(['2027-01-02', '2027-01-09', '2027-01-16'])
    expect(c.offers[0].from).toBe(2_350_000)
  })
  it('does not offer a trip that leaves today', () => {
    const entry = tourEntry(tour({ departures: [{ departureDate: today, priceAdult: 1_000_000 }, { departureDate: '2026-12-24', priceAdult: 1_000_000 }] as GroupTour['departures'] }))
    expect(entry.offers(need({ dateFrom: null, dateTo: null }), today).map((o) => o.date)).toEqual(['2026-12-24'])
  })
  it('never carries staff-only fields', () => {
    expect(JSON.stringify(findProducts(entries, need(), today))).not.toContain('GIÁ VỐN')
    const hotel = showroomEntry({ id: 'h', kind: 'HOTEL', areaId: 'a', slug: 'ks', name: 'KS', summary: 's', verificationNote: 'nội bộ', facts: [], amenities: [], location: {}, status: 'PUBLISHED' } as never, { name: 'Cát Bà' } as never)
    expect(JSON.stringify([hotel, hotel.offers(need(), today)])).not.toContain('nội bộ')
  })
  it('notices a price that changed or a tour taken down since', () => {
    const old = findProducts(entries, need(), today).candidates
    expect(changedOptions(old, entries, need(), today)).toEqual([])
    const dearer = [tourEntry(tour({ departures: [{ departureDate: '2027-02-06', priceAdult: 15_990_000 }] as GroupTour['departures'] }))]
    expect(changedOptions(old, dearer, need(), today)).toEqual(expect.arrayContaining(['Quảng Châu – Thâm Quyến ngày 06/02: giá đã đổi', 'Quảng Châu – Chu Hải – Phật Sơn: không còn bán trên web']))
  })
})

const found = findProducts(entries, need(), today)
const suggestion = buildSuggestion(
  { opening: 'Dạ em chào anh/chị. Giá chỉ 9.990.000đ thôi ạ.', picks: [{ ref: 'group_tour:quang-chau', offerId: 'sai', reason: 'r', pitch: 'Lịch gọn, hợp nhà có bé.' }, { ref: 'bịa', offerId: null, reason: '', pitch: '' }], closing: 'Anh/chị đi được từ mùng 1 không ạ?' },
  found,
  need(),
  { note: 'Em kiểm tra lại số chỗ rồi báo ngay ạ.', signature: 'Minh Việt Travel · Hotline 0934 368 132' },
  today,
)

describe('the message', () => {
  it('drops invented products and sentences with numbers, repairs a wrong date', () => {
    expect(suggestion.options.filter((o) => o.selected).map((o) => o.offerId)).toEqual(['group_tour:quang-chau@2027-02-06'])
    expect(suggestion.opening).toBe('Dạ em chào anh/chị.')
    expect(withoutNumbers('Đi ngày 6 tháng 2 nhé. Rất hợp với bé.')).toBe('Rất hợp với bé.')
  })
  it('does not cut a sentence at "TP."', () => {
    expect(withoutNumbers('Em nhận nhu cầu đi Hà Nội từ TP. Hồ Chí Minh ngày 5/1. Bên em chưa có combo này.')).toBe('Bên em chưa có combo này.')
    expect(withoutNumbers('Mình bay từ TP. Hồ Chí Minh ạ. Rất hợp với bé.')).toBe('Mình bay từ TP. Hồ Chí Minh ạ. Rất hợp với bé.')
  })
  it('writes prices, dates and links from the data and passes its own check', () => {
    const text = assembleMessage(suggestion)
    expect(text).toContain('- Khởi hành: T7, 06/02/2027, về 09/02/2027, từ Hải Phòng')
    expect(text).toContain('13.990.000đ')
    expect(text).toContain('https://www.minhviettravel.com/tour-ghep-quoc-te/quang-chau/chuong-trinh-tour')
    expect(checkMessage(text, suggestion.options, need())).toEqual([])
  })
  const issues = (text: string) => checkMessage(text, suggestion.options, need(), ['cao cấp'])
  it.each(['13.990.000đ', '13,99 triệu', '14 triệu', '13tr990', '13.990k', 'khoảng 15 triệu một người', '06/02', '6/2/2027', 'ngày 9 tháng 2', 'hỗ trợ 24/7', 'gọi 0934 368 132', '2 trẻ em 5 tuổi, 4 ngày 3 đêm', 'em kiểm tra còn chỗ rồi báo', '13 triệu 990'])('accepts "%s"', (t) => {
    expect(issues(t)).toEqual([])
  })
  // 14.990.000 is the real price of the other tour, which is not in this message.
  it.each(['12.990.000đ', '14.990.000đ', '13,5 triệu', '13tr9', '990k', '2990000 đồng', '07/02', '06/02/2028', 'ngày 7 tháng 3', 'Tour vẫn còn chỗ ạ', 'còn 5 chỗ', 'Em đã giữ chỗ', 'gọi [số điện thoại]'])('locks "%s"', (t) => {
    expect(isBlocked(issues(t))).toBe(true)
  })
  it('only warns about wording', () => {
    expect(issues('Khách sạn CAO CẤP')).toEqual([{ level: 'warn', message: 'Có cụm từ không nên dùng: "cao cấp".' }])
  })
  it('reads several numbers in one line', () => {
    expect(findMoney('từ 13.990.000đ đến 15 triệu, phụ thu 500k')).toHaveLength(3)
    expect(findDates('06/02 – 09/02/2027')).toHaveLength(2)
  })
})
