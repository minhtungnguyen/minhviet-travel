import { describe, expect, it } from 'vitest'
import { dateFacts, planDiffers, readFileFacts } from '@/lib/supplier-sheets/file-facts'
import { flightGroups, groupDates, isSpread, judgeDates, routeGroups } from '@/lib/supplier-sheets/groups'
import type { SheetProgram } from '@/lib/supplier-sheets/model'

const TODAY = '2030-01-01'
const LINK = (n: number) => `https://docs.google.com/document/d/file-number-${n}-xxxxxxxx/edit`
const row = (key: string, dates: string[], links: number[], more: Partial<SheetProgram> = {}): SheetProgram => ({
  key, name: 'ALPHA – BETA – GAMMA', tab: 'NHẬT', section: 'CUNG VÀNG (06 NGÀY 05 ĐÊM)', links: links.map(LINK), departures: dates.map((date) => ({ date, price: 40_000_000 })), ...more,
})
const file = (table: string, home: string, day3 = 'Đền chùa') => readFileFacts(`GIÁ TOUR TRỌN GÓI
${table}
NGÀY 1: Hà Nội ✈ Alpha
21:00 Hướng dẫn viên đón đoàn ra sân bay đáp chuyến bay XX101 lúc 00:25
NGÀY 2: Beta (Ăn trưa và tối)
NGÀY 3: ${day3} (Ăn 3 bữa)
Xe đưa quý khách ra sân bay lên ${home}`)
const morning = (days: string, price = '40.000.000VND') => `${days} | ${price} | Hành trình đi / XX101 Hà Nội – Alpha (00:25 - 06:40) / Hành trình về / 27XX202 Gamma – Hà Nội (09:30 - 13:45)`

describe('readFileFacts', () => {
  it('reads departure days, price, flights and day headlines, not the return date', () => {
    const facts = file(morning('12/02 – 17/02'), 'XX202 cất cánh lúc 09:30')
    expect(facts.lines).toEqual([{ days: ['02-12'], prices: [40_000_000], flights: [{ code: 'XX101', time: '00:25' }, { code: 'XX202', time: '09:30' }] }])
    expect(facts.plan).toEqual(['Hà Nội ✈ Alpha', 'Beta', 'Đền chùa'])
    expect(dateFacts(facts, '2030-02-12')).toMatchObject({ unnamed: false, clash: undefined })
  })
  it('takes the month of the end date, and the flights of the merged cell above', () => {
    const facts = file(`${morning('05 – 10/04')}\n09/04 – 14/04 / (Mùng 1) | 41.000.000VND`, 'XX202 cất cánh lúc 09:30')
    expect(dateFacts(facts, '2030-04-05').flights).toHaveLength(2)
    expect(dateFacts(facts, '2030-04-09')).toMatchObject({ prices: [41_000_000], flights: [{ code: 'XX101' }, { code: 'XX202' }] })
    expect(dateFacts(facts, '2030-04-20').unnamed).toBe(true)
  })
  it('finds a file that contradicts itself', () => {
    expect(dateFacts(file(morning('10/03 – 15/03'), 'XX385 (16:35 – 20:05)'), '2030-03-10').clash).toEqual({ table: [{ code: 'XX101', time: '00:25' }, { code: 'XX202', time: '09:30' }], text: [{ code: 'XX385', time: '16:35' }] })
  })
  it('compares day headlines by their words', () => {
    expect(planDiffers(['Hà Nội – Alpha', 'BETA'], ['Alpha, Hà Nội', 'Beta', 'Gamma'])).toEqual([3])
  })
})

describe('routeGroups', () => {
  it('puts rows of one programme together and keeps other routes, shops and lengths apart', () => {
    const programs = [
      row('a', ['2030-02-12'], [1], { remark: 'NO SHOP\nXX101 HAN - ALP 00:25 06:40' }),
      row('b', ['2030-03-12'], [2], { remark: 'NO SHOP · XX109 HAN - ALP 08:25 14:40' }),
      row('c', ['2030-03-12'], [3], { remark: 'CÓ SHOP' }),
      row('d', ['2030-03-12'], [4], { name: 'GAMMA – BETA – ALPHA' }),
      row('e', ['2030-03-12'], [5], { remark: 'NO SHOP', duration: '5N4Đ' }),
      row('f', ['2029-03-12'], [6], { remark: 'NO SHOP' }),
    ]
    expect(routeGroups(programs, TODAY).map((g) => g.rows.map((r) => r.key))).toEqual([['a', 'b'], ['c'], ['d'], ['e'], ['f']])
  })
  it('gives every date its file and only ticks dates flown like the tour', () => {
    const [group] = routeGroups([row('a', ['2030-02-12'], [1]), row('b', ['2030-03-10', '2030-03-12'], [2, 3]), row('c', ['2030-04-05'], [4]), row('d', ['2030-04-20'], [5])], TODAY)
    expect(isSpread(group, TODAY)).toBe(true)
    const files = {
      [LINK(1)]: file(morning('12/02 – 17/02'), 'XX202 cất cánh lúc 09:30'),
      // The files stand in another order than the dates.
      [LINK(2)]: file(morning('12/03 – 17/03'), 'XX202 cất cánh lúc 09:30', 'Mặc Kimono'),
      [LINK(3)]: file(morning('10/03 – 15/03'), 'XX385 (16:35 – 20:05)'),
      [LINK(4)]: file(morning('05 – 10/04').replace('XX101', 'XX109').replace('00:25', '08:00'), 'XX202 lúc 09:30'),
    }
    const dates = groupDates(group, files, TODAY)
    expect(dates.map((d) => d.link)).toEqual([LINK(1), LINK(3), LINK(2), LINK(4), LINK(5)])
    const verdicts = judgeDates(dates, ['2030-02-12'])
    expect(dates.map((d) => verdicts.get(d.id)!.state)).toEqual(['ON_TOUR', 'CLASH', 'SAME', 'CLASH', 'UNKNOWN'])
    expect(verdicts.get(dates[2].id)!.planDays).toEqual([3])
    expect(flightGroups(dates).map((g) => g.length)).toEqual([2, 1, 1])
    // Nothing to compare with: nobody is told that it fits.
    expect(new Set([...judgeDates(dates, []).values()].map((v) => v.state))).toEqual(new Set(['CLASH', 'UNKNOWN']))
  })
  it('uses the flights written in the row when there is no file', () => {
    const [group] = routeGroups([row('a', ['2030-02-12'], [], { remark: 'XX 101 (HAN - ALP) 11:35 - 13:10 · XX 202 (GAM - HAN) 14:20 - 16:05' }), row('b', ['2030-03-12'], [], { remark: 'XX107 HAN - ALP 17:05 - 18:30' })], TODAY)
    expect(groupDates(group, {}, TODAY).map((d) => d.facts?.flights.map((f) => f.code))).toEqual([['XX101', 'XX202'], ['XX107']])
  })
})
