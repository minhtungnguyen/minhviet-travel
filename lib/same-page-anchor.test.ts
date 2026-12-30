import { describe, expect, it } from 'vitest'
import { isSamePageAnchor } from './same-page-anchor'

const page = 'https://minhviettravel.com/tin-tuc/bai-viet?x=1#dau'

describe('isSamePageAnchor', () => {
  it('accepts anchors inside the current page', () => {
    expect(isSamePageAnchor('#muc-2', page)).toBe(true)
    expect(isSamePageAnchor('/tin-tuc/bai-viet?x=1#muc-2', page)).toBe(true)
  })
  it('rejects other pages, even with an anchor', () => {
    expect(isSamePageAnchor('/tin-tuc', page)).toBe(false)
    expect(isSamePageAnchor('/#lead-form', page)).toBe(false)
    expect(isSamePageAnchor('/tin-tuc/bai-viet?x=2#muc-2', page)).toBe(false)
    expect(isSamePageAnchor('https://zalo.me/tin-tuc/bai-viet?x=1#a', page)).toBe(false)
  })
  it('rejects links without a real anchor', () => {
    expect(isSamePageAnchor('#', page)).toBe(false)
    expect(isSamePageAnchor('tel:0934368132', page)).toBe(false)
    expect(isSamePageAnchor('http://[', page)).toBe(false)
  })
})
