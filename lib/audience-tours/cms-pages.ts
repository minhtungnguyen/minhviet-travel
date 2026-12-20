import { audiencePageSchema, audienceSectionLabels } from '@/lib/audience-tours/audience-page-content'
import { tourDoanhNghiepSeed } from '@/lib/audience-tours/seeds/tour-doanh-nghiep'
import { tourGiaDinhSeed } from '@/lib/audience-tours/seeds/tour-gia-dinh'
import { teamBuildingSeed } from '@/lib/audience-tours/seeds/team-building'
import { tourHocSinhSinhVienSeed } from '@/lib/audience-tours/seeds/tour-hoc-sinh-sinh-vien'

/**
 * Registry entries for the three audience pages (brief mục 16). The CMS
 * key doubles as the URL path so the menu, sitemap and redirects all use
 * one name.
 */
export const AUDIENCE_PAGE_KEYS = ['tour-doanh-nghiep', 'tour-hoc-sinh-sinh-vien', 'tour-gia-dinh', 'team-building'] as const
export type AudiencePageKey = (typeof AUDIENCE_PAGE_KEYS)[number]

export const AUDIENCE_CMS_PAGES = {
  'tour-doanh-nghiep': {
    key: 'tour-doanh-nghiep',
    label: 'Tour doanh nghiệp',
    path: '/tour-doanh-nghiep',
    pageType: 'LANDING_PAGE' as const,
    schema: audiencePageSchema,
    seed: tourDoanhNghiepSeed,
    sectionLabels: audienceSectionLabels,
  },
  // Owner 20/12/2026: tour trải nghiệm, hướng nghiệp HS-SV thuộc nhóm Tour đoàn thiết kế riêng.
  'tour-hoc-sinh-sinh-vien': {
    key: 'tour-hoc-sinh-sinh-vien',
    label: 'Tour học sinh, sinh viên',
    path: '/tour-hoc-sinh-sinh-vien',
    pageType: 'LANDING_PAGE' as const,
    schema: audiencePageSchema,
    seed: tourHocSinhSinhVienSeed,
    sectionLabels: audienceSectionLabels,
  },
  'tour-gia-dinh': {
    key: 'tour-gia-dinh',
    label: 'Tour gia đình',
    path: '/tour-gia-dinh',
    pageType: 'LANDING_PAGE' as const,
    schema: audiencePageSchema,
    seed: tourGiaDinhSeed,
    sectionLabels: audienceSectionLabels,
  },
  'team-building': {
    key: 'team-building',
    label: 'Team Building',
    path: '/team-building',
    pageType: 'LANDING_PAGE' as const,
    schema: audiencePageSchema,
    seed: teamBuildingSeed,
    sectionLabels: audienceSectionLabels,
  },
}
