import { describe, expect, it } from 'vitest'
import { AI_IMPORT_BUCKET, AI_IMPORT_LEGACY_BUCKET, downloadSource, moveLegacySources, signSource, uploadSource, type StorageLike } from '@/lib/ai-import/source-storage'

/** In-memory Supabase Storage: buckets → path → bytes. */
function fakeStorage(buckets: Record<string, Map<string, Buffer>>, opts: { corruptCopy?: boolean } = {}): StorageLike {
  return {
    from(bucket: string) {
      const files = buckets[bucket]
      const missing = { message: 'Bucket not found' }
      return {
        async upload(path: string, data: Buffer | Blob) {
          if (!files) return { error: missing }
          const bytes = Buffer.isBuffer(data) ? data : Buffer.from(await (data as Blob).arrayBuffer())
          files.set(path, opts.corruptCopy && bucket === AI_IMPORT_BUCKET ? Buffer.concat([bytes, Buffer.from('!')]) : bytes)
          return { error: null }
        },
        async download(path: string) {
          const bytes = files?.get(path)
          return bytes ? { data: new Blob([new Uint8Array(bytes)]), error: null } : { data: null, error: { message: 'Object not found' } }
        },
        async createSignedUrl(path: string) {
          return files?.has(path) ? { data: { signedUrl: `https://signed/${bucket}/${path}` }, error: null } : { data: null, error: { message: 'Object not found' } }
        },
        async remove(paths: string[]) {
          for (const p of paths) files?.delete(p)
          return { error: null }
        },
      }
    },
  }
}

describe('AI Import original files: locked bucket (owner 15/12/2026, câu 14)', () => {
  it('writes new files to supplier-private, and to media-private only while SQL 0054 has not run', async () => {
    const after = { [AI_IMPORT_BUCKET]: new Map<string, Buffer>(), [AI_IMPORT_LEGACY_BUCKET]: new Map<string, Buffer>() }
    expect(await uploadSource(fakeStorage(after), 'ai-import/j/01-a.docx', Buffer.from('a'), '')).toBe(AI_IMPORT_BUCKET)
    const before = { [AI_IMPORT_LEGACY_BUCKET]: new Map<string, Buffer>() }
    expect(await uploadSource(fakeStorage(before), 'ai-import/j/01-a.docx', Buffer.from('a'), '')).toBe(AI_IMPORT_LEGACY_BUCKET)
  })

  it('reads and signs from whichever bucket holds the file', async () => {
    const buckets = {
      [AI_IMPORT_BUCKET]: new Map([['ai-import/new/01.docx', Buffer.from('new')]]),
      [AI_IMPORT_LEGACY_BUCKET]: new Map([['ai-import/old/01.docx', Buffer.from('old')]]),
    }
    const storage = fakeStorage(buckets)
    expect(Buffer.from(await (await downloadSource(storage, 'ai-import/old/01.docx'))!.arrayBuffer()).toString()).toBe('old')
    expect(Buffer.from(await (await downloadSource(storage, 'ai-import/new/01.docx'))!.arrayBuffer()).toString()).toBe('new')
    expect(await signSource(storage, 'ai-import/old/01.docx', 60)).toBe(`https://signed/${AI_IMPORT_LEGACY_BUCKET}/ai-import/old/01.docx`)
    expect(await signSource(storage, 'ai-import/new/01.docx', 60)).toBe(`https://signed/${AI_IMPORT_BUCKET}/ai-import/new/01.docx`)
    expect(await downloadSource(storage, 'ai-import/none.docx')).toBeNull()
  })

  it('moves: copy, check size + sha256, then delete the old file; safe to run twice', async () => {
    const buckets = {
      [AI_IMPORT_BUCKET]: new Map<string, Buffer>(),
      [AI_IMPORT_LEGACY_BUCKET]: new Map([
        ['ai-import/j1/01-a.docx', Buffer.from('aaa')],
        ['ai-import/j2/01-b.pdf', Buffer.from('bbbb')],
      ]),
    }
    const storage = fakeStorage(buckets)
    const paths = async () => ['ai-import/j1/01-a.docx', 'ai-import/j2/01-b.pdf']
    const first = await moveLegacySources(storage, paths)
    expect(first.moved).toHaveLength(2)
    expect(buckets[AI_IMPORT_LEGACY_BUCKET].size).toBe(0)
    expect(buckets[AI_IMPORT_BUCKET].get('ai-import/j2/01-b.pdf')?.toString()).toBe('bbbb')
    const again = await moveLegacySources(storage, paths)
    expect(again).toEqual({ moved: [], skipped: ['ai-import/j1/01-a.docx', 'ai-import/j2/01-b.pdf'], failed: [] })
  })

  it('keeps the old file when the copy does not match', async () => {
    const buckets = { [AI_IMPORT_BUCKET]: new Map<string, Buffer>(), [AI_IMPORT_LEGACY_BUCKET]: new Map([['ai-import/j/01.docx', Buffer.from('x')]]) }
    const report = await moveLegacySources(fakeStorage(buckets, { corruptCopy: true }), async () => ['ai-import/j/01.docx'])
    expect(report.failed).toHaveLength(1)
    expect(buckets[AI_IMPORT_LEGACY_BUCKET].has('ai-import/j/01.docx')).toBe(true)
  })
})
