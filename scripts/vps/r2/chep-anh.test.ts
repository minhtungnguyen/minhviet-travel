import { describe, expect, it } from 'vitest'
import { compare, copyBack, copyToR2 } from './chep-anh.mjs'
import { sha256Hex, type R2Bucket } from '@/lib/media/r2.mjs'
import type { SupabaseBucket } from './chep-anh.mjs'

const bytes = (s: string) => new TextEncoder().encode(s)
type Stored = { body: Uint8Array; hash: string }

function fakes(old: Record<string, string>, copied: Record<string, string> = {}) {
  const supabase = new Map(Object.entries(old).map(([k, v]) => [k, bytes(v)]))
  const r2 = new Map<string, Stored>(Object.entries(copied).map(([k, v]) => [k, { body: bytes(v), hash: sha256Hex(bytes(v)) }]))
  const damage = new Set<string>()
  const from = {
    list: async () => [...supabase].map(([name, b]) => ({ name, size: b.length, type: 'image/webp' })),
    read: async (name: string) => supabase.get(name)!,
    write: async (name: string, b: Uint8Array) => void supabase.set(name, b),
  } as unknown as SupabaseBucket
  const to = {
    list: async () => [...r2].map(([name, f]) => ({ name, size: f.body.length })),
    put: async (name: string, b: Uint8Array) => {
      r2.set(name, { body: damage.has(name) ? bytes('x'.repeat(b.length)) : b, hash: sha256Hex(b) })
      return sha256Hex(b)
    },
    get: async (name: string) => {
      const f = r2.get(name)
      return f ? new Response(f.body as BodyInit, { headers: { 'x-amz-meta-sha256': f.hash } }) : new Response('', { status: 404 })
    },
  } as unknown as R2Bucket
  return { supabase, r2, damage, from, to }
}

describe('copy tool', () => {
  it('counting copies nothing; copying copies the rest and can be repeated', async () => {
    const f = fakes({ a: 'mot', b: 'hai' }, { a: 'mot' })
    expect(await copyToR2(f.from, f.to, { write: false })).toMatchObject({ done: 1, already: 1, failed: [] })
    expect(f.r2.size).toBe(1)
    expect(await copyToR2(f.from, f.to, { write: true })).toMatchObject({ done: 1, bytes: 3, already: 1, failed: [] })
    expect(await copyToR2(f.from, f.to, { write: true })).toMatchObject({ done: 0, already: 2 })
    expect(await compare(f.from, f.to)).toMatchObject({ done: 2, failed: [] })
  })

  it('reports a damaged, missing or different copy', async () => {
    const f = fakes({ a: 'mot', b: 'hai', c: 'dai hon' }, { c: 'khac' })
    f.damage.add('a')
    expect((await copyToR2(f.from, f.to, { write: true })).failed.map((x) => x.name).sort()).toEqual(['a', 'c'])
    f.r2.delete('b')
    expect((await compare(f.from, f.to)).failed.map((x) => x.name).sort()).toEqual(['a', 'b', 'c'])
  })

  it('copies back only what Supabase lacks', async () => {
    const f = fakes({ a: 'mot' }, { a: 'mot', moi: 'anh moi' })
    expect(await copyBack(f.to, f.from)).toMatchObject({ done: 1, already: 1, failed: [] })
    expect(f.supabase.get('moi')).toEqual(bytes('anh moi'))
  })
})
