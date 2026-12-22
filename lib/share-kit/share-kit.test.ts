import { describe, expect, it } from 'vitest'
import { classifyTouch } from '@/lib/attribution/attribution'
import {
  allowedActions,
  buildCaption,
  buildHashtags,
  buildShareUrl,
  checkPost,
  defaultCampaign,
  isValidCampaign,
  renderTemplate,
  slugifyCampaign,
  toHashtag,
  type ShareSource,
} from '@/lib/share-kit/share-kit'
import { shareKitContentSchema, shareKitContentSeed, SHARE_KIT_CMS_KEY } from '@/lib/share-kit/share-kit-content'
import { resolveShareImageUrl } from '@/lib/share-kit/image-source'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const SITE = 'https://www.minhviettravel.com'
const tour: ShareSource = {
  type: 'group_tour',
  ref: 'nhat-ban-6n5d',
  title: 'Nhật Bản 6N5Đ: Tokyo – Phú Sĩ',
  summary: 'Tour ghép khởi hành hàng tháng.',
  path: '/tour-ghep-quoc-te/nhat-ban-6n5d',
  image: { src: '/images/tokyo.jpg', alt: 'Tokyo' },
  facts: ['6 ngày 5 đêm', 'Khởi hành từ Hà Nội'],
  highlights: ['Ngắm núi Phú Sĩ', 'Tắm onsen', 'Mua sắm Ginza', 'Điểm thứ tư không hiện'],
  tagWords: ['Nhật Bản', 'Tokyo'],
}

describe('UTM link', () => {
  it('adds UTM tags the site classifies as the right channel', () => {
    const url = buildShareUrl(SITE, tour.path, 'zalo', 'tet-2027')
    expect(url).toBe('https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban-6n5d?utm_source=zalo&utm_medium=social&utm_campaign=tet-2027&utm_content=share-kit')
    for (const ch of ['facebook', 'zalo', 'tiktok'] as const) {
      expect(classifyTouch({ url: buildShareUrl(SITE, '/', ch, 'x') })?.channel).toBe(ch)
    }
  })
  it('campaign names are slugs', () => {
    expect(slugifyCampaign('  Tết 2027 – Nhật Bản!! ')).toBe('tet-2027-nhat-ban')
    expect(defaultCampaign(tour)).toBe('tour-ghep-nhat-ban-6n5d')
    expect(isValidCampaign('tet-2027')).toBe(true)
    expect(isValidCampaign('Tết')).toBe(false)
  })
})

describe('hashtags', () => {
  it('normalises words', () => {
    expect(toHashtag('Hạ Long', { stripAccents: true })).toBe('#HaLong')
    expect(toHashtag('#du lịch')).toBe('#DuLịch')
    expect(toHashtag('2027')).toBeNull()
    expect(toHashtag('  ')).toBeNull()
  })
  it('brand first, no duplicates, capped', () => {
    expect(buildHashtags(['MinhVietTravel'], ['TourGhep'], ['Nhật Bản', 'nhat ban', 'Tokyo'])).toEqual(['#MinhVietTravel', '#TourGhep', '#NhatBan', '#Tokyo'])
    expect(buildHashtags([], [], ['a1', 'b2', 'c3', 'd4'], 2)).toHaveLength(2)
  })
})

describe('caption', () => {
  it('fills the template, max 3 highlights, channel hashtag limit', () => {
    const c = buildCaption({ source: tour, channel: 'zalo', template: shareKitContentSeed.templates.zalo, hashtags: ['#A', '#B', '#C', '#D'], shareUrl: 'https://x/y', hotline: '0934 368 132' })
    expect(c).toContain('Nhật Bản 6N5Đ')
    expect(c).toContain('• 6 ngày 5 đêm')
    expect(c).toContain('https://x/y')
    expect(c).toContain('#A #B #C')
    expect(c).not.toContain('#D')
    const fb = buildCaption({ source: tour, channel: 'facebook', template: shareKitContentSeed.templates.facebook, hashtags: [], shareUrl: 'https://x/y', hotline: '1' })
    expect(fb).toContain('✓ Tắm onsen')
    expect(fb).not.toContain('Điểm thứ tư')
  })
  it('TikTok gets a bio note instead of a dead link', () => {
    const c = buildCaption({ source: tour, channel: 'tiktok', template: '{link}', hashtags: [], shareUrl: 'https://x/y', hotline: '1' })
    expect(c).toBe('link ở phần giới thiệu (bio)')
  })
  it('empty variables leave no stacked blank lines; unknown variables stay visible', () => {
    expect(renderTemplate('A\n\n{x}\n\n{y}\n\nB {z}', { x: '', y: '' })).toBe('A\n\nB {z}')
  })
})

describe('checkPost', () => {
  it('blocks over-long captions and warns on small images / leftovers', () => {
    expect(checkPost({ channel: 'zalo', caption: 'a'.repeat(2001), hashtags: [], image: { src: 'x' } })[0].level).toBe('error')
    const w = checkPost({ channel: 'facebook', caption: 'xin chào {ten}', hashtags: ['#1', '#2', '#3', '#4', '#5', '#6'], image: { src: 'x', width: 500 } }).map((x) => x.level)
    expect(w).toEqual(['warn', 'warn', 'warn'])
    expect(checkPost({ channel: 'facebook', caption: 'ok', hashtags: [], image: null })).toHaveLength(1)
  })
})

describe('allowedActions (mirror of the DB trigger)', () => {
  const writer = { userId: 'u1', canCreate: true, canApprove: false, isSuperAdmin: false }
  const approver = { userId: 'u2', canCreate: true, canApprove: true, isSuperAdmin: false }
  it('copy only after approval; no self-approval except SUPER_ADMIN', () => {
    expect(allowedActions({ status: 'draft', createdBy: 'u1' }, writer)).toMatchObject({ submit: true, copy: false, approve: false })
    expect(allowedActions({ status: 'pending', createdBy: 'u1' }, approver)).toMatchObject({ approve: true, reject: true })
    expect(allowedActions({ status: 'pending', createdBy: 'u2' }, approver).approve).toBe(false)
    expect(allowedActions({ status: 'pending', createdBy: 'u2' }, { ...approver, isSuperAdmin: true }).approve).toBe(true)
    expect(allowedActions({ status: 'approved', createdBy: 'u1' }, writer)).toMatchObject({ copy: true, markShared: true })
    expect(allowedActions({ status: 'shared', createdBy: 'u1' }, writer)).toMatchObject({ edit: false, archive: false, copy: true })
  })
})

describe('image source allowlist (no open proxy)', () => {
  const origin = 'https://www.minhviettravel.com'
  it('allows own files, Supabase public storage and known partner hosts', () => {
    expect(resolveShareImageUrl('/images/a.jpg', origin)?.toString()).toBe('https://www.minhviettravel.com/images/a.jpg')
    expect(resolveShareImageUrl('https://abc.supabase.co/storage/v1/object/public/media-public/a.webp', origin)).not.toBeNull()
    expect(resolveShareImageUrl('https://static.vinwonders.com/x.jpg', origin)).not.toBeNull()
  })
  it('refuses everything else', () => {
    for (const bad of ['//evil.com/a.jpg', 'https://evil.com/a.jpg', 'http://www.minhviettravel.com/a.jpg', 'https://abc.supabase.co/rest/v1/users', 'https://u:p@www.minhviettravel.com/a', 'https://www.minhviettravel.com:8443/a', '/../etc/passwd', 'file:///etc/passwd', 'http://169.254.169.254/']) {
      expect(resolveShareImageUrl(bad, origin)).toBeNull()
    }
  })
})

describe('CMS block', () => {
  it('seed is valid and registered', () => {
    expect(shareKitContentSchema.parse(shareKitContentSeed)).toEqual(shareKitContentSeed)
    expect(CMS_PAGES[SHARE_KIT_CMS_KEY].key).toBe(SHARE_KIT_CMS_KEY)
  })
})

describe('defaultCampaign length', () => {
  it('cuts long slugs at a hyphen, max 40', () => {
    const c = defaultCampaign({ type: 'group_tour', ref: 'nhat-ban-mua-hoa-anh-dao-osaka-phu-si-tokyo' })
    expect(c).toBe('tour-ghep-nhat-ban-mua-hoa-anh-dao-osaka')
    expect(c.length).toBeLessThanOrEqual(40)
    expect(isValidCampaign(c)).toBe(true)
  })
})

describe('Google Business channel (Trợ lý truyền thông PR3)', () => {
  it('tags links so Nguồn khách files them under Google Maps, and uses the button hint instead of a link', async () => {
    const { buildShareUrl, buildCaption, checkPost } = await import('@/lib/share-kit/share-kit')
    const url = new URL(buildShareUrl('https://www.minhviettravel.com', '/tin-tuc/a', 'google_business', 'tin-a'))
    expect(url.searchParams.get('utm_source')).toBe('gbp')
    const caption = buildCaption({
      source: { type: 'article', ref: 'a', title: 'Tin A', summary: 'Tóm tắt', path: '/tin-tuc/a', image: null, facts: [], highlights: [], tagWords: [] },
      channel: 'google_business',
      template: '{tieu_de}\nChi tiết: {link}',
      hashtags: [],
      shareUrl: url.toString(),
      hotline: '0934 368 132',
    })
    expect(caption).toContain('Tìm hiểu thêm')
    expect(checkPost({ channel: 'google_business', caption, hashtags: ['#A'], image: null }).map((w) => w.message)).toContain('Google Business không cần hashtag.')
  })
})
