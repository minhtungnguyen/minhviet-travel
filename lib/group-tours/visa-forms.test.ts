import { describe, expect, it } from 'vitest'
import { splitVisaNotes, visaFormsPayload } from '@/lib/group-tours/visa-forms'
import { downloadFormSchema } from '@/modules/group-tours/schemas/group-tour.schema'

const URL_OK = 'https://x.supabase.co/storage/v1/object/public/media-public/to-khai.pdf'

describe('bước C: visa, hộ chiếu, form tải về', () => {
  it('moves "Visa:" lines out of Lưu ý', () => {
    const out = splitVisaNotes('Visa: Hộ chiếu còn hạn 6 tháng\nKhông nhận khách mang thai\nvisa : đi bằng giấy thông hành')
    expect(out.visa).toEqual(['Hộ chiếu còn hạn 6 tháng', 'đi bằng giấy thông hành'])
    expect(out.rest).toBe('Không nhận khách mang thai')
  })
  it('accepts PDF / Word from the public library only, ≤ 10 MB', () => {
    const base = { kind: 'GUIDE' as const, label: 'Hướng dẫn', url: URL_OK, fileName: 'to-khai.pdf', mime: 'application/pdf' as const, sizeBytes: 1000 }
    expect(downloadFormSchema.safeParse(base).success).toBe(true)
    expect(downloadFormSchema.safeParse({ ...base, url: 'https://evil.example/f.pdf' }).success).toBe(false)
    expect(downloadFormSchema.safeParse({ ...base, sizeBytes: 10 * 1024 * 1024 + 1 }).success).toBe(false)
    expect(downloadFormSchema.safeParse({ ...base, mime: 'application/zip' }).success).toBe(false)
    expect(downloadFormSchema.safeParse({ ...base, url: 'javascript:alert(1)//storage/v1/object/public/media-public/a' }).success).toBe(false)
  })
  it('tờ khai khách điền must be Word, never PDF (owner 14/12/2026)', () => {
    const form = { kind: 'FORM' as const, label: 'Tờ khai thông tin visa đoàn', url: URL_OK.replace('.pdf', '.docx'), fileName: 'to-khai.docx', sizeBytes: 1000 }
    expect(downloadFormSchema.safeParse({ ...form, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }).success).toBe(true)
    expect(downloadFormSchema.safeParse({ ...form, mime: 'application/msword' }).success).toBe(true)
    expect(downloadFormSchema.safeParse({ ...form, mime: 'application/pdf' }).success).toBe(false)
  })
  it('sends nothing before migration 0053', () => {
    expect(visaFormsPayload({ visaInfo: 'x', passportSample: null, downloadForms: [] }, false)).toEqual({})
    expect(visaFormsPayload({ visaInfo: '  ', passportSample: null, downloadForms: [] }, true)).toEqual({ visaInfo: undefined, passportSample: undefined, downloadForms: [] })
  })
})
