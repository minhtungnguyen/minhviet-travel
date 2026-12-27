import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadSharePointFile, SHAREPOINT_LINK } from '@/lib/google-sheets/download'

vi.mock('server-only', () => ({}))
const LINK = 'https://fake-my.sharepoint.com/:x:/g/personal/a_b/FAKE_id-1'
afterEach(() => vi.unstubAllGlobals())
const answer = (status: number, headers: [string, string][], body = '') => new Response(status === 200 ? body : null, { status, headers })

describe('Excel trên SharePoint', () => {
  it('carries the guest cookie to the file', async () => {
    const calls: [string, string][] = []
    vi.stubGlobal('fetch', async (url: URL, init: { headers: { cookie: string } }) => {
      calls.push([url.pathname, init.headers.cookie])
      return calls.length === 1 ? answer(302, [['location', '/personal/a_b/file.xlsx'], ['set-cookie', 'FedAuth=abc; path=/']]) : answer(200, [], 'PK..')
    })
    expect((await downloadSharePointFile(LINK)).toString()).toBe('PK..')
    expect(calls).toEqual([['/:x:/g/personal/a_b/FAKE_id-1', ''], ['/personal/a_b/file.xlsx', 'FedAuth=abc']])
  })
  it('never follows to another host', async () => {
    const fetched = vi.fn(async () => answer(302, [['location', 'https://login.microsoftonline.com/x']]))
    vi.stubGlobal('fetch', fetched)
    await expect(downloadSharePointFile(LINK)).rejects.toThrow('Không có quyền xem bảng')
    expect(fetched).toHaveBeenCalledTimes(1)
    expect(SHAREPOINT_LINK.test('https://fake.sharepoint.com.evil.test/:x:/g/personal/a_b')).toBe(false)
  })
})
