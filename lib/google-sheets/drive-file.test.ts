import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadDriveFile, fileNameOf } from '@/lib/google-sheets/drive-file'
import { driveFileOf } from '@/lib/google-sheets/drive-link'

vi.mock('server-only', () => ({}))
afterEach(() => vi.unstubAllGlobals())
const ID = '1FAKEfake_fake-FAKE0123456789'

describe('link file chương trình', () => {
  it('reads the id of every kind of Drive link', () => {
    expect(driveFileOf(`https://docs.google.com/document/d/${ID}/edit?usp=sharing&rtpof=true`)).toEqual({ id: ID, type: 'document' })
    expect(driveFileOf(`https://docs.google.com/document/u/0/d/${ID}/edit`)).toEqual({ id: ID, type: 'document' })
    expect(driveFileOf(`https://drive.google.com/file/d/${ID}/view?usp=sharing`)).toEqual({ id: ID, type: 'file' })
    expect(driveFileOf(`https://drive.google.com/open?id=${ID}`)).toEqual({ id: ID, type: 'file' })
  })
  it('refuses folders and every other address', () => {
    for (const link of [`https://drive.google.com/drive/folders/${ID}`, `https://docs.google.com.evil.test/document/d/${ID}/edit`, `http://docs.google.com/document/d/${ID}/edit`, `https://evil.test/file/d/${ID}/view`, `https://drive.google.com/open?id=../../x`, 'http://169.254.169.254/', 'x']) expect(driveFileOf(link), link).toBeNull()
  })
})

describe('tải file từ Drive', () => {
  const file = (name: string, body = 'PK..') => new Response(body, { status: 200, headers: { 'content-type': 'application/x-docx; charset=x', 'content-disposition': `attachment; filename="x.docx"; filename*=UTF-8''${encodeURIComponent(name)}` } })
  it('keeps the Vietnamese name', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => file('TẾT NHẬT.docx')))
    expect(await downloadDriveFile({ id: ID, type: 'file' })).toMatchObject({ name: 'TẾT NHẬT.docx', mime: 'application/x-docx', data: Buffer.from('PK..') })
    expect(fileNameOf('attachment; filename="../a.docx"')).toBe('.. a.docx')
    // What Drive really sends for a file uploaded by hand: raw UTF-8 bytes, no filename*.
    expect(fileNameOf(`attachment; filename="${Buffer.from('MÙA LÁ ĐỎ.docx').toString('latin1')}"`)).toBe('MÙA LÁ ĐỎ.docx')
  })
  it('asks Google for a Word copy of a page written in Google Docs', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => (urls.push(url), urls.length === 1 ? new Response('<html>', { status: 400 }) : file('a.docx')))
    expect((await downloadDriveFile({ id: ID, type: 'document' })).name).toBe('a.docx')
    expect(urls[1]).toBe(`https://docs.google.com/document/d/${ID}/export?format=docx`)
  })
  it('says so when the file is gone or needs a sign-in', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Sign in', { status: 200, headers: { 'content-type': 'text/html' } }))
    await expect(downloadDriveFile({ id: ID, type: 'file' })).rejects.toThrow('đã xóa file hoặc tắt chia sẻ')
    vi.stubGlobal('fetch', async () => new Response('', { status: 503 }))
    await expect(downloadDriveFile({ id: ID, type: 'file' })).rejects.toThrow('đang bận')
  })
})
