import { describe, expect, it } from 'vitest'
import { businessAccountContentSchema, businessAccountContentSeed } from '@/lib/business-account/business-account-content'
import { BUSINESS_ACCOUNT_PATH } from '@/lib/business-account/paths'
import { CMS_PAGES } from '@/lib/cms/page-registry'
import { siteMenuSchema, siteMenuSeed } from '@/lib/site-menu/site-menu'

describe('Tài khoản doanh nghiệp (brief mục 18, phương án A)', () => {
  it('seed is valid and registered as a CMS page', () => {
    expect(businessAccountContentSchema.safeParse(businessAccountContentSeed).success).toBe(true)
    expect(CMS_PAGES['tai-khoan-doanh-nghiep'].path).toBe(BUSINESS_ACCOUNT_PATH)
  })

  it('promises no portal feature that does not exist yet', () => {
    const all = JSON.stringify(businessAccountContentSeed).toLowerCase()
    for (const banned of ['theo dõi booking', 'theo dõi báo giá', 'quản lý hành trình', 'hóa đơn điện tử', 'tạo tài khoản', 'đăng ký ngay', 'năm kinh nghiệm', 'hàng đầu']) {
      expect(all, banned).not.toContain(banned)
    }
  })

  it('a menu saved before mục 18 (no accountLinkLabel) still loads', () => {
    const oldUtility: Record<string, unknown> = { ...siteMenuSeed.utility }
    delete oldUtility.accountLinkLabel
    expect(siteMenuSchema.safeParse({ ...siteMenuSeed, utility: oldUtility }).success).toBe(true)
  })
})
