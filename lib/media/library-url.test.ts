import { describe, expect, it, vi } from 'vitest'
import { MEDIA_PUBLIC_URL, isSafeStoragePath, libraryStoragePath } from '@/lib/media/library-url'
import { isLibraryImage } from '@/lib/media/optimized-image'
import { textReferencesPath } from '@/modules/media/application/media-usage'
import { isLibraryImage as isImportImage } from '@/lib/ai-import/group-tours/checks'
import { dealImageSchema } from '@/modules/content/schemas/deal.schema'

vi.mock('server-only', () => ({}))

const SUPABASE = 'https://abc.supabase.co/storage/v1/object/public/media-public/'

describe('libraryStoragePath', () => {
  it('reads both addresses of a Library file', () => {
    expect(libraryStoragePath('/kho-anh/a-b.webp')).toBe('a-b.webp')
    expect(libraryStoragePath(`${SUPABASE}2026/a-b.webp`)).toBe('2026/a-b.webp')
  })

  it.each([null, '', '/images/a.jpg', '/kho-anh/', '/kho-anh/../.env', '/kho-anh/%2e%2e/x', '/kho-anh/a%2f..%2fb', '/kho-anh/a.jpg?x=1', '//evil.example/kho-anh/a.jpg', 'https://evil.example/storage/v1/object/public/media-public/a.jpg', 'https://abc.supabase.co/storage/v1/object/public/media-private/a.jpg'])(
    'refuses %s',
    (src) => expect(libraryStoragePath(src)).toBeNull(),
  )
})

it('isSafeStoragePath refuses hidden files and climbing out', () => {
  expect(isSafeStoragePath('a/b.jpg')).toBe(true)
  for (const bad of ['', '.env', 'a/../b', 'a//b', '/a', 'a\\b', 'ảnh.jpg']) expect(isSafeStoragePath(bad)).toBe(false)
})

it('every place that recognises a Library photo knows the new address', () => {
  const src = '/kho-anh/a-b.webp'
  expect(isLibraryImage(src)).toBe(true)
  expect(isLibraryImage('/kho-anh/logo.svg')).toBe(false)
  expect(isImportImage(src)).toBe(true)
  expect(dealImageSchema.safeParse(src).success).toBe(true)
  expect(MEDIA_PUBLIC_URL.test(src)).toBe(true)
  expect(MEDIA_PUBLIC_URL.test(`${SUPABASE}f.docx`)).toBe(true)
  expect(MEDIA_PUBLIC_URL.test('/images/a.jpg')).toBe(false)
  expect(textReferencesPath(src, 'a-b.webp')).toBe(true)
  expect(textReferencesPath(src, 'other.webp')).toBe(false)
})
