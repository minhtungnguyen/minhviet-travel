import { describe, expect, it } from 'vitest'
import { productPath, productRefFromPath } from './product-ref'

describe('productRefFromPath', () => {
  it('maps product detail pages', () => {
    expect(productRefFromPath('https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban-6n5d?utm_source=zalo#lich')).toEqual({ type: 'group_tour_international', key: 'nhat-ban-6n5d' })
    expect(productRefFromPath('/tour-ghep-trong-nuoc/sapa-3n2d/')).toEqual({ type: 'group_tour_domestic', key: 'sapa-3n2d' })
    expect(productRefFromPath('/hotels/khach-san-a')).toEqual({ type: 'hotel', key: 'khach-san-a' })
    expect(productRefFromPath('/cruises/du-thuyen-b')).toEqual({ type: 'cruise', key: 'du-thuyen-b' })
    expect(productRefFromPath('/ve-vui-choi/nha-trang/vinwonders-nha-trang')).toEqual({ type: 'park', key: 'vinwonders-nha-trang' })
  })
  it('ignores listings, compare, results and other pages', () => {
    for (const p of ['/', '/tour-ghep-quoc-te', '/tour-ghep-quoc-te/so-sanh?ids=a,b', '/ve-vui-choi/ket-qua/MV1', '/ve-vui-choi/nha-trang', '/tin-tuc/bai-a', '/combo/ha-long/goi-a', '', null]) {
      expect(productRefFromPath(p)).toBeNull()
    }
  })
  it('builds paths back', () => {
    expect(productPath({ type: 'hotel', key: 'a' })).toBe('/hotels/a')
    expect(productPath({ type: 'park', key: 'b' }, 'nha-trang')).toBe('/ve-vui-choi/nha-trang/b')
    expect(productPath({ type: 'park', key: 'b' })).toBe('')
  })
})
