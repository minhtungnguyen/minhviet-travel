import { describe, expect, it, vi } from 'vitest'
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js'
import config from '@/next.config.mjs'
import { withRoute } from '@/shared/http/handle-route'
import { readUploadForm } from '@/shared/http/form-data'
import { AI_IMPORT_MAX_TOTAL_MB, uploadSizeProblem } from '@/lib/ai-import/limits'
import { SUPPLIER_DOC_MAX_BYTES } from '@/lib/suppliers/documents/model'
import type { NextRequest } from 'next/server'

const MB = 1024 * 1024
const post = (body: BodyInit, type?: string) => new Request('http://x/api', { method: 'POST', body, headers: type ? { 'content-type': type } : undefined })

describe('upload size', () => {
  // proxy.ts runs on /api, and Next then cuts bodies at 10 MB unless told otherwise.
  it('Next lets through every upload size the routes accept', () => {
    const limit = config(PHASE_DEVELOPMENT_SERVER).experimental?.proxyClientMaxBodySize
    expect(limit).toBeGreaterThan(AI_IMPORT_MAX_TOTAL_MB * MB)
    expect(limit).toBeGreaterThan(SUPPLIER_DOC_MAX_BYTES)
  })

  it('names the file that is too heavy before sending', () => {
    expect(uploadSizeProblem([{ name: 'a.docx', size: 15 * MB }])).toBeNull()
    expect(uploadSizeProblem([{ name: 'a.docx', size: 21 * MB }])).toContain('"a.docx" nặng 21 MB')
    expect(uploadSizeProblem([{ name: 'a', size: 15 * MB }, { name: 'b', size: 15 * MB }])).toContain('30 MB')
  })
})

describe('readUploadForm', () => {
  it('returns the form when the body is complete', async () => {
    const form = new FormData()
    form.set('a', '1')
    expect((await readUploadForm(post(form))).get('a')).toBe('1')
  })

  it('explains a cut-off body in Vietnamese', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const cut = post('--b\r\nContent-Disposition: form-data; name="files"; filename="a.docx"\r\n\r\nabc', 'multipart/form-data; boundary=b')
    await expect(readUploadForm(cut)).rejects.toMatchObject({ code: 'VALIDATION_ERROR', message: expect.stringContaining('chưa nhận đủ file') })
    log.mockRestore()
  })
})

it('an unexpected route error is Vietnamese, carries a lookup code and leaks nothing', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const res = await withRoute(async () => {
    throw new Error('secret detail')
  })(post('x') as unknown as NextRequest)
  const body = await res.json()
  expect(res.status).toBe(500)
  expect(body.error.message).toContain('Hệ thống gặp lỗi')
  expect(body.error.message).toContain(body.requestId)
  expect(JSON.stringify(body)).not.toContain('secret')
  log.mockRestore()
})
