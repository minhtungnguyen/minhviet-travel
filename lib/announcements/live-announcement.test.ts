import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { toLiveAnnouncement } from '@/lib/announcements/get-live-announcement'

describe('toLiveAnnouncement', () => {
  it('splits paragraphs on blank lines and fills defaults', () => {
    const a = toLiveAnnouncement({ id: 'a', title: null, message: 'Một\n\nHai\ndòng', link_href: null, cta_label: null, show_contacts: null, updated_at: 't1' })
    expect(a.title).toBe('Thông báo')
    expect(a.paragraphs).toEqual(['Một', 'Hai\ndòng'])
    expect(a.ctaLabel).toBe('Tiếp tục vào website')
    expect(a.showContacts).toBe(true)
  })
  it('changes version on every edit', () => {
    const row = { id: 'a', title: 'T', message: 'x', link_href: '/uu-dai', cta_label: null, show_contacts: false, updated_at: 't1' }
    expect(toLiveAnnouncement(row).version).not.toBe(toLiveAnnouncement({ ...row, updated_at: 't2' }).version)
    expect(toLiveAnnouncement(row).ctaLabel).toBe('Xem chi tiết')
  })
})
