import { describe, expect, it } from 'vitest'
import { applyContentOverrides } from '@/lib/cms/page-overrides'
import { groupTourPageSchema, groupTourPageSeeds } from '@/lib/group-tours/cms-content'
import { dateButtonText } from '@/lib/group-tours/quote-labels'

const seed = groupTourPageSeeds['tour-ghep-quoc-te']

describe('tour ghép: chữ nút báo giá / giữ chỗ', () => {
  it('ngày có giá thì gửi yêu cầu giữ chỗ, chưa có giá thì nhận báo giá', () => {
    expect(dateButtonText(seed.quote, true, '31/12/2026')).toBe('Gửi yêu cầu giữ chỗ ngày 31/12/2026')
    expect(dateButtonText(seed.quote, false, '31/12/2026')).toBe('Nhận báo giá ngày 31/12/2026')
  })

  it('bản CMS cũ chỉ có title/text/note vẫn hợp lệ và nhận chữ giữ chỗ mặc định', () => {
    const old = { title: 'Hỏi giá', text: 'Nội dung cũ', note: 'Ghi chú cũ' }
    const { content, rejected } = applyContentOverrides(groupTourPageSchema, seed, [{ sectionKey: 'quote', blocks: [{ config: old }] }])
    expect(rejected).toEqual([])
    expect(content.quote).toEqual({ ...seed.quote, ...old })
  })
})
