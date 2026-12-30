import { describe, expect, it, vi } from 'vitest'
import { cleanJson } from '@/lib/ai-import/text'
import { mostSimilar } from '@/lib/ai-import/similar'
import { checkAgainstSheet, supplierNamesIn } from '@/lib/ai-import/group-tours/sheet-check'
import type { AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import type { ImportFlag } from '@/lib/ai-import/group-tours/checks'
import { jobOptionsSchema } from '@/lib/ai-import/job-model'
import { rowState, sourceOf, type FileImport } from '@/lib/supplier-sheets/file-imports'
import type { SheetProgram } from '@/lib/supplier-sheets/model'

vi.mock('server-only', () => ({}))
const A = 'https://docs.google.com/document/d/1FAKEfakefakeFAKE_A/edit'
const B = 'https://docs.google.com/document/d/1FAKEfakefakeFAKE_B/edit'
const TODAY = '2027-01-10'
const row: SheetProgram = { key: 'cung duong vang', name: 'Cung đường vàng', tab: 'HP', links: [A, B], departures: [{ date: '2027-01-05', price: 1 }, { date: '2027-03-17', price: 30_000_000, com: 2_000_000 }, { date: '2027-03-31', price: 31_000_000 }] }
const supplier = { id: '11111111-1111-4111-8111-111111111111', shortName: 'Du lịch Giả Định', fullName: 'Công ty Giả Định' }
const SHEET = '22222222-2222-4222-8222-222222222222'

describe('trạng thái một dòng', () => {
  const job = (link: string, status: FileImport['status']): FileImport => ({ jobId: 'j', link, status })
  it('shows what still needs a person first', () => {
    expect(rowState(row, [], false, TODAY)).toBe('NEW')
    expect(rowState(row, [], true, TODAY)).toBe('DONE')
    expect(rowState(row, [job(A, 'imported'), job(B, 'ready')], true, TODAY)).toBe('READY')
    expect(rowState(row, [job(A, 'rejected')], false, TODAY)).toBe('NEW')
    expect(rowState({ ...row, links: ['https://example.test/a.pdf'] }, [], false, TODAY)).toBeNull()
  })
  it('uses the newest job of a file', () => expect(rowState(row, [job(A, 'processing'), job(A, 'failed')], false, TODAY)).toBe('READING'))
})

describe('nguồn ghi vào việc nhập', () => {
  const source = sourceOf(supplier, SHEET, row, A, TODAY)
  it('never holds Com, and survives saving', () => {
    expect(JSON.stringify(source)).not.toContain('2000000')
    expect(source.departures).toEqual([{ date: '2027-03-17', price: 30_000_000 }, { date: '2027-03-31', price: 31_000_000 }])
    expect(jobOptionsSchema.parse(JSON.parse(JSON.stringify({ source }))).source).toEqual(source)
    // A damaged source must not lose the other options.
    expect(jobOptionsSchema.parse({ staffNote: 'x', source: { link: 1 } })).toMatchObject({ staffNote: 'x', source: undefined })
  })

  const flagsFor = (departures: { departureDate: string; priceAdult: number | null }[], priceKind = 'RETAIL', tours = 1) => {
    const flags: ImportFlag[] = []
    checkAgainstSheet({ departures, priceKind } as unknown as AiTour, 0, tours, source, TODAY, flags)
    return flags.map((f) => `${f.level}: ${f.message}`)
  }
  it('compares dates and prices with the table', () => {
    expect(flagsFor([{ departureDate: '2027-03-17', priceAdult: 30_000_000 }])).toEqual(['info: Bảng còn 1 ngày khác của chương trình này: 31/03/2027'])
    expect(flagsFor([{ departureDate: '2027-03-17', priceAdult: 29_000_000 }, { departureDate: '2027-03-31', priceAdult: null }])).toEqual(['yellow: Ngày 17/03/2027: file ghi 29.000.000đ, bảng ghi 30.000.000đ'])
    expect(flagsFor([{ departureDate: '2027-04-02', priceAdult: 1 }])[0]).toContain('không có ở dòng này trong bảng')
  })
  it('stays quiet about partner prices and other tours in the same file', () => {
    expect(flagsFor([{ departureDate: '2027-03-17', priceAdult: 1 }], 'PARTNER', 2)).toEqual([])
    expect(flagsFor([{ departureDate: '2027-04-02', priceAdult: 1 }], 'RETAIL', 2)).toEqual([])
  })
})

it('finds the supplier name as a word, short ones only as written', () => {
  expect(supplierNamesIn('Xe của du lịch giả định đón khách', ['Du lịch Giả Định', 'TAT'])).toEqual(['Du lịch Giả Định'])
  expect(supplierNamesIn('Tất cả bữa ăn, tat', ['TAT'])).toEqual([])
  expect(supplierNamesIn('Quà TAT tặng', ['TAT'])).toEqual(['TAT'])
})

describe('file gần giống', () => {
  const lines = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `Dòng lịch trình số ${i + from} của chương trình`)
  it('finds the same programme on another date, not another programme', () => {
    const march = [...lines(40), 'Khởi hành ngày 17/03/2027 giá 30.000.000'].join('\n')
    const april = [...lines(40), 'Khởi hành ngày 05/04/2027 giá 31.000.000'].join('\n')
    expect(mostSimilar(april, [{ text: lines(40, 100).join('\n') }, { text: march }])).toMatchObject({ item: { text: march }, score: expect.closeTo(0.976, 2) })
    expect(mostSimilar(april, [{ text: lines(40, 12).join('\n') }])).toBeNull()
    expect(mostSimilar('Ảnh', [{ text: 'Ảnh' }])).toBeNull()
  })
})

it('drops the characters Postgres refuses, keeps Vietnamese and emoji', () => {
  expect(cleanJson({ a: ['H\u0000ải Phòng 🇯🇵', '\ud83d x'], b: null, c: 3 })).toEqual({ a: ['Hải Phòng 🇯🇵', ' x'], b: null, c: 3 })
})
