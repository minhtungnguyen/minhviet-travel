import { describe, expect, it } from 'vitest'
import { creditOfCaption, draftKeyboard, draftOfText, isPhotoPrompt, parsePhotoCallback, photoCallback, photoPrompt, photoWarning, readSentPhoto } from '@/lib/ai-marketing/telegram/photo-card'
import { jobIdOfPrompt, parseCallback } from '@/lib/ai-marketing/telegram/card'

const ID = '0b6f3a2e-1c2d-4e5f-8a9b-0c1d2e3f4a5b'

describe('Telegram photo card', () => {
  it('buttons fit 64 bytes, parse back, and never read as a publish button', () => {
    const data = photoCallback('restore', ID, '0123456789')
    expect(Buffer.byteLength(data)).toBeLessThanOrEqual(64)
    expect(parsePhotoCallback(data)).toEqual({ action: 'restore', jobId: ID, key: '0123456789' })
    expect(parsePhotoCallback(photoCallback('web', ID))).toEqual({ action: 'web', jobId: ID, key: null })
    expect(parseCallback(data)).toBeNull()
    expect(parsePhotoCallback(`ap:p:${ID}`)).toBeNull()
  })

  it('the prompt carries the draft', () => {
    const text = photoPrompt('Tin', ID)
    expect(isPhotoPrompt(text)).toBe(true)
    expect(jobIdOfPrompt(text)).toBe(ID)
  })

  it('takes the largest size, refuses HEIC, other files and files Telegram will not hand over', () => {
    expect(readSentPhoto({ message_id: 1, photo: [{ file_id: 's', width: 90, height: 60 }, { file_id: 'l', width: 1280, height: 853 }] })).toEqual({ fileId: 'l', width: 1280, height: 853 })
    expect(readSentPhoto({ message_id: 1, document: { file_id: 'd', file_name: 'IMG_1.HEIC' } })).toHaveProperty('problem')
    expect(readSentPhoto({ message_id: 1, document: { file_id: 'd', mime_type: 'application/pdf' } })).toHaveProperty('problem')
    expect(readSentPhoto({ message_id: 1, document: { file_id: 'd', mime_type: 'image/jpeg', file_size: 30_000_000 } })).toHaveProperty('problem')
    expect(readSentPhoto({ message_id: 1, document: { file_id: 'd', mime_type: 'image/jpeg', file_size: 3_000_000 } })).toHaveProperty('fileId', 'd')
    expect(readSentPhoto({ message_id: 1 })).toBeNull()
  })

  it('warns about portrait and small photos only', () => {
    expect(photoWarning(800, 1200)).toContain('Ảnh dọc')
    expect(photoWarning(800, 500)).toContain('nhỏ')
    expect(photoWarning(1280, 853)).toBeNull()
  })

  it('default-cover drafts come first; a title shared by two drafts is not guessed', () => {
    const drafts = [{ jobId: 'a', title: 'Hạ Long mùa đông', hasPhoto: true }, { jobId: 'b', title: 'Hạ Long', hasPhoto: false }]
    expect(draftKeyboard(drafts).inline_keyboard[0][0].text).toBe('🖼 Hạ Long')
    expect(draftOfText('Ảnh bìa: Hạ Long', drafts)).toBe('b')
    expect(draftOfText('Ảnh bìa: Hạ Long mùa đông', drafts)).toBeNull()
  })

  it('reads the credit typed with the photo', () => {
    expect(creditOfCaption('Nguồn:  Báo Quảng Ninh')).toBe('Báo Quảng Ninh')
    expect(creditOfCaption(undefined)).toBeNull()
  })
})
