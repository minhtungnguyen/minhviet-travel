import { describe, expect, it, vi } from 'vitest'
import { findPossibleDuplicates, normalizeSupplierName } from '@/lib/suppliers/duplicates'
import { supplierInputSchema, supplierLabel } from '@/lib/suppliers/schema'
import {
  docReminders,
  docTiming,
  linkName,
  promotionToDealPrefill,
  supplierDocInputSchema,
  supplierFilePath,
  type SupplierDoc,
} from '@/lib/suppliers/documents/model'
import { SupplierDocService, type SupplierFileStore } from '@/lib/suppliers/documents/service'
import type { SupplierDocRepository } from '@/lib/suppliers/documents/repository'
import type { ActorContext } from '@/shared/auth/guards'

const SUP = '5d000000-0000-4000-8000-000000000001'
const WEB = '00000000-0000-4000-8000-000000000003'

const doc = (over: Partial<SupplierDoc>): SupplierDoc => ({
  id: over.id ?? 'd1',
  supplierId: SUP,
  kind: 'TA_RATE',
  title: 'Giá TA 2027',
  links: [],
  newBookingsOnly: false,
  status: 'ACTIVE',
  ...over,
})

describe('chuẩn hóa tên nhà cung cấp', () => {
  it('shows "KÝ HIỆU · Tên ngắn" and falls back to the full name', () => {
    expect(supplierLabel({ code: 'DSV', shortName: 'Di Sản Việt', fullName: 'Công ty X' })).toBe('DSV · Di Sản Việt')
    expect(supplierLabel({ code: 'DSV', fullName: 'Công ty X' })).toBe('DSV · Công ty X')
  })

  it('requires the short name and checks the tax code', () => {
    const base = { code: 'vphl', fullName: 'Công ty Giả lập' }
    expect(supplierInputSchema.safeParse(base).success).toBe(false)
    const ok = supplierInputSchema.parse({ ...base, shortName: 'Vinpearl Hạ Long', taxCode: '0100 000 001', serviceTypes: ['HOTEL'], relation: '' })
    expect(ok.code).toBe('VPHL')
    expect(ok.taxCode).toBe('0100000001')
    expect(ok.relation).toBeUndefined()
    expect(supplierInputSchema.safeParse({ ...base, shortName: 'X Y', taxCode: '12345' }).success).toBe(false)
    expect(supplierInputSchema.safeParse({ ...base, shortName: 'X Y', taxCode: '0100000001-002' }).success).toBe(true)
    // Groups are a list in the database now: it refuses an unknown key (supplier_groups_contacts_terms.test.sql).
    expect(supplierInputSchema.safeParse({ ...base, shortName: 'X Y', serviceTypes: ['spa &'] }).success).toBe(false)
  })

  it('normalises names without accents and company / hotel words', () => {
    expect(normalizeSupplierName('Công ty TNHH Vinpearl Hạ Long')).toBe('vinpearl ha long')
    expect(normalizeSupplierName('Vinpearl Resort & Spa Hạ Long')).toBe('vinpearl ha long')
    expect(normalizeSupplierName('Đất Việt Tour')).toBe('dat viet tour')
  })

  it('warns on the same tax code or a near-identical name, never on itself', () => {
    const list = [
      { id: 'a', code: 'VPHL', fullName: 'Công ty TNHH Vinpearl Hạ Long', shortName: 'Vinpearl Hạ Long', taxCode: '0100000001' },
      { id: 'b', code: 'DSV', fullName: 'Công ty Di Sản Việt', shortName: 'Di Sản Việt' },
    ]
    expect(findPossibleDuplicates({ fullName: 'Vinpearl Resort & Spa Hạ Long' }, list)).toEqual([{ id: 'a', label: 'VPHL · Vinpearl Hạ Long', reason: 'name' }])
    expect(findPossibleDuplicates({ fullName: 'Tên khác hẳn', taxCode: '0100000001' }, list)[0].reason).toBe('tax_code')
    expect(findPossibleDuplicates({ fullName: 'Công ty Di Sản Việt' }, list, 'b')).toEqual([])
    expect(findPossibleDuplicates({ fullName: 'Flamingo Cát Bà' }, list)).toEqual([])
  })
})

describe('hồ sơ nhà cung cấp: thời hạn và nhắc việc', () => {
  const today = '2027-06-01'
  it('works out the status from the dates', () => {
    expect(docTiming(doc({ validFrom: '2027-07-01', validTo: '2027-12-31' }), today)).toBe('UPCOMING')
    expect(docTiming(doc({ validFrom: '2027-01-01', validTo: '2027-12-31' }), today)).toBe('ACTIVE')
    expect(docTiming(doc({ validTo: '2027-06-30' }), today)).toBe('EXPIRING') // 29 days, rate sheet warns at 30
    expect(docTiming(doc({ kind: 'PROMOTION', validTo: '2027-06-30' }), today)).toBe('ACTIVE') // promotion warns at 7
    expect(docTiming(doc({ kind: 'PROMOTION', validTo: '2027-06-05' }), today)).toBe('EXPIRING')
    expect(docTiming(doc({ validTo: '2027-05-31' }), today)).toBe('EXPIRED')
    expect(docTiming(doc({}), today)).toBe('NO_TERM')
    expect(docTiming(doc({ status: 'ARCHIVED', validTo: '2027-05-31' }), today)).toBe('ARCHIVED')
  })

  it('reminds about a rate sheet ending with no newer one, not when a newer one exists', () => {
    const old = doc({ id: 'old', validTo: '2027-05-31' })
    expect(docReminders([old], today)).toHaveLength(1)
    expect(docReminders([old], today)[0].tone).toBe('danger')
    const next = doc({ id: 'new', validFrom: '2027-06-01', validTo: '2027-12-31' })
    expect(docReminders([old, next], today)).toEqual([])
    // A newer sheet for ANOTHER hotel does not count.
    expect(docReminders([old, { ...next, showroomItemId: 'h2' }], today)).toHaveLength(1)
    expect(docReminders([doc({ kind: 'PROMOTION', validTo: '2027-06-03' })], today)[0].text).toContain('03/06/2027')
    expect(docReminders([doc({ kind: 'PHOTO_LINK', validTo: '2027-05-01' })], today)).toEqual([])
  })

  it('validates documents', () => {
    expect(supplierDocInputSchema.safeParse({ kind: 'PHOTO_LINK', title: 'Ảnh', links: [{ label: '', url: 'drive.google.com/x' }] }).success).toBe(false)
    expect(supplierDocInputSchema.safeParse({ kind: 'TA_RATE', title: 'Giá', validFrom: '2027-12-31', validTo: '2027-01-01' }).success).toBe(false)
    const ok = supplierDocInputSchema.parse({ kind: 'PROMOTION', title: 'Ưu đãi hè', minNights: '2', showroomItemId: '' })
    expect(ok.minNights).toBe(2)
    expect(ok.showroomItemId).toBeUndefined()
  })

  it('names links and builds safe file paths inside the supplier folder', () => {
    expect(linkName('https://drive.google.com/drive/folders/abc')).toBe('Thư mục Google Drive')
    expect(linkName('https://docs.google.com/document/d/x')).toBe('Google Docs')
    expect(linkName('https://x.vn', 'Ảnh phòng')).toBe('Ảnh phòng')
    const path = supplierFilePath(SUP, 'TA_RATE', 'Bảng giá TA 2027 (Đặc biệt).xlsx', new Date('2027-01-02T00:00:00Z'))
    expect(path.startsWith(`suppliers/${SUP}/locked/20270102-`)).toBe(true)
    expect(path.endsWith('Bang-gia-TA-2027-Dac-biet-.xlsx')).toBe(true)
    expect(supplierFilePath(SUP, 'BROCHURE', 'a.pdf').startsWith(`suppliers/${SUP}/general/`)).toBe(true)
    expect(supplierFilePath(SUP, 'OTHER', '../../etc/passwd')).not.toContain('/../')
  })

  it('carries only names, dates and conditions into a deal draft (never the promotion text)', () => {
    const prefill = promotionToDealPrefill(
      doc({ kind: 'PROMOTION', title: 'Ưu đãi hè', content: 'Giá net 1.200.000', validFrom: '2027-05-01', validTo: '2027-06-30', stayTo: '2027-08-31', minNights: 2, newBookingsOnly: true }),
    )
    expect(prefill).toEqual({
      title: 'Ưu đãi hè',
      startsAt: '2027-05-01T00:00',
      endsAt: '2027-06-30T23:59',
      travelPeriod: '… – 31/08/2027',
      conditions: ['Chỉ áp dụng cho đặt phòng mới', 'Ở tối thiểu 2 đêm'],
    })
    expect(JSON.stringify(prefill)).not.toContain('1.200.000')
  })
})

describe('SupplierDocService', () => {
  const actor = (perms: string[]): ActorContext =>
    ({ userId: 'u1', organizationId: 'o1', roles: [], permissions: new Set(perms) }) as unknown as ActorContext
  const store = (): SupplierFileStore & { put: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> } => ({
    put: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
    sign: vi.fn(async () => 'https://signed'),
    sha256: () => 'a'.repeat(64),
  })
  const repo = (over: Partial<SupplierDocRepository> = {}) =>
    ({
      listForSupplier: vi.fn(async () => [doc({ id: 'ta', filePath: 'p' } as Partial<SupplierDoc>), doc({ id: 'drive', kind: 'PHOTO_LINK' })]),
      findById: vi.fn(async () => null),
      create: vi.fn(async () => 'new-id'),
      update: vi.fn(async () => undefined),
      setStatus: vi.fn(async () => undefined),
      ...over,
    }) as unknown as SupplierDocRepository

  it('hides locked documents from people without supplier.rates.read and never returns file paths', async () => {
    const service = new SupplierDocService(repo(), store(), vi.fn(async () => undefined))
    const marketing = await service.list(actor(['supplier.docs.read']), SUP)
    expect(marketing?.map((d) => d.id)).toEqual(['drive'])
    const product = await service.list(actor(['supplier.docs.read', 'supplier.rates.read']), SUP)
    expect(product?.map((d) => d.id)).toEqual(['ta', 'drive'])
    expect(JSON.stringify(product)).not.toContain('filePath')
    await expect(service.list(actor([]), SUP)).rejects.toThrow()
  })

  it('refuses a locked kind without supplier.rates.read, before storing any file', async () => {
    const files = store()
    const service = new SupplierDocService(repo(), files, vi.fn(async () => undefined))
    await expect(
      service.save(actor(['supplier.docs.manage']), WEB, SUP, null, { kind: 'TA_RATE', title: 'Giá' }, { name: 'gia.xlsx', mime: '', data: Buffer.from('x') }, 'r'),
    ).rejects.toThrow(/ngăn khóa/)
    expect(files.put).not.toHaveBeenCalled()
  })

  it('stores the file under the supplier folder, logs, and removes the file again when the row is refused', async () => {
    const files = store()
    const audit = vi.fn(async () => undefined)
    const ok = new SupplierDocService(repo(), files, audit)
    const id = await ok.save(
      actor(['supplier.docs.manage', 'supplier.rates.read']),
      WEB,
      SUP,
      null,
      { kind: 'TA_RATE', title: 'Giá TA 2027', validFrom: '2027-01-01', validTo: '2027-12-31' },
      { name: 'gia.xlsx', mime: 'x', data: Buffer.from('x') },
      'r',
    )
    expect(id).toBe('new-id')
    expect(String(files.put.mock.calls[0][0]).startsWith(`suppliers/${SUP}/locked/`)).toBe(true)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ reason: 'TA_RATE file' })) // no locked file name in the log
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'supplier.document.created' }))

    const failing = new SupplierDocService(repo({ create: vi.fn(async () => { throw new Error('rls') }) }), files, audit)
    await expect(
      failing.save(actor(['supplier.docs.manage']), WEB, SUP, null, { kind: 'BROCHURE', title: 'Fact sheet' }, { name: 'fs.pdf', mime: '', data: Buffer.from('x') }, 'r'),
    ).rejects.toThrow('rls')
    expect(files.remove).toHaveBeenCalledTimes(1)
  })

  it('refuses empty documents and unknown file types', async () => {
    const service = new SupplierDocService(repo(), store(), vi.fn(async () => undefined))
    const a = actor(['supplier.docs.manage'])
    await expect(service.save(a, WEB, SUP, null, { kind: 'OTHER', title: 'Trống' }, null, 'r')).rejects.toThrow(/ít nhất/)
    await expect(service.save(a, WEB, SUP, null, { kind: 'OTHER', title: 'Exe' }, { name: 'x.exe', mime: '', data: Buffer.from('x') }, 'r')).rejects.toThrow(/Chỉ nhận/)
  })

  it('logs every opened locked file, not the general ones', async () => {
    const audit = vi.fn(async () => undefined)
    const locked = doc({ id: 'ta', file: { name: 'gia.xlsx' } }) as SupplierDoc & { filePath: string; websiteId: string }
    locked.filePath = `suppliers/${SUP}/locked/gia.xlsx`
    locked.websiteId = WEB
    const service = new SupplierDocService(repo({ findById: vi.fn(async () => locked) }), store(), audit)
    expect(await service.openFile(actor(['supplier.rates.read']), WEB, SUP, 'ta', 'r')).toBe('https://signed')
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'supplier.document.file_opened', reason: 'TA_RATE', entityId: 'ta' }))
    await expect(service.openFile(actor(['supplier.docs.read']), WEB, SUP, 'ta', 'r')).rejects.toThrow()
    await expect(service.openFile(actor(['supplier.rates.read']), WEB, 'another-supplier', 'ta', 'r')).rejects.toThrow()

    const general = { ...locked, kind: 'BROCHURE' as const }
    const audit2 = vi.fn(async () => undefined)
    await new SupplierDocService(repo({ findById: vi.fn(async () => general) }), store(), audit2).openFile(actor(['supplier.docs.read']), WEB, SUP, 'b', 'r')
    expect(audit2).not.toHaveBeenCalled()
  })
})
