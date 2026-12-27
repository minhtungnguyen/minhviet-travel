import { describe, expect, it } from 'vitest'
import { addTransport, hasTransport } from './transport-text'

describe('ô Phương tiện của tour thiết kế riêng', () => {
  it('nối thêm phương tiện, giữ nguyên chữ đã nhập', () => {
    expect(addTransport('', 'Xe giường nằm')).toBe('Xe giường nằm')
    expect(addTransport('Xe du lịch 16–45 chỗ, ', 'Tàu thủy cao tốc')).toBe('Xe du lịch 16–45 chỗ, tàu thủy cao tốc')
  })
  it('không thêm trùng, không nhầm tàu hỏa với tàu hỏa cao tốc', () => {
    expect(addTransport('Máy bay khứ hồi, ca nô cao tốc', 'Cano cao tốc')).toBe('Máy bay khứ hồi, ca nô cao tốc')
    expect(hasTransport('Tàu hỏa cao tốc', 'Tàu hỏa')).toBe(false)
    expect(hasTransport('Máy bay, tàu hỏa', 'Tàu hỏa')).toBe(true)
  })
})
