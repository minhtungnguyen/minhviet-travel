import { expect, test } from 'vitest'
import { buildStoragePath } from './storage-path'

test('folds Vietnamese names to an ASCII key', () => {
  expect(buildStoragePath('Ảnh Hạ Long đẹp.JPG', 'id')).toBe('id-anh-ha-long-dep.jpg')
})

test('keeps plain names and handles missing extension', () => {
  expect(buildStoragePath('banner_2026 (1).png', 'id')).toBe('id-banner-2026-1.png')
  expect(buildStoragePath('README', 'id')).toBe('id-readme')
  expect(buildStoragePath('Ảnh.webp', 'id')).toBe('id-anh.webp')
  expect(buildStoragePath('???.png', 'id')).toBe('id-file.png')
})
