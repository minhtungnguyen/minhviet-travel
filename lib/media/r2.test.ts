import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { R2Bucket } from '@/lib/media/r2.mjs'

afterEach(() => vi.unstubAllGlobals())

describe('R2Bucket.put', () => {
  it('sends the length R2 demands, also when Next.js rebuilds a Request (29/12/2026: every upload got 411)', async () => {
    // What Next.js' patched fetch does to a Request: the body becomes a stream of unknown length.
    const plainFetch = fetch
    vi.stubGlobal('fetch', (input: Request | string, init?: RequestInit) =>
      plainFetch(typeof input === 'string' ? input : new Request(input.url, { method: input.method, headers: input.headers, body: input.body, duplex: 'half' } as RequestInit), init))
    const server = createServer((req, res) => {
      req.resume().on('end', () => res.writeHead(req.headers['content-length'] === '3' && req.headers.authorization ? 200 : 411).end())
    })
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    try {
      const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      const bucket = new R2Bucket({ accountId: 'a'.repeat(32), accessKeyId: 'id', secretAccessKey: 'secret', publicBucket: 'anh', endpoint })
      await expect(bucket.put('a.webp', new Uint8Array([1, 2, 3]), 'image/webp')).resolves.toHaveLength(64)
    } finally {
      server.close()
    }
  })
})
