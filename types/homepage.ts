import type { SERVICE_COLOR_KEYS, SERVICE_ICON_KEYS } from '@/lib/cms/schema'
import type { CmsImage, CmsLink, ConfidenceLevel, PriceType, VerifiedStat } from '@/types/cms'
import type { TourDeparture } from '@/types/tour-availability'

/** One hero background: a photo, plus an optional video that only computers play. */
export interface HeroScene {
  image: { src: string; alt: string }
  video?: string
}

export interface HeroContent {
  eyebrow: string
  headline: string
  headlineAccent: string
  subhead: string
  primaryCta: CmsLink
  secondaryCta: CmsLink
  scenes: HeroScene[]
  proofStat: VerifiedStat
}

export interface AudienceSegment {
  id: string
  label: string
  icon: 'building' | 'landmark' | 'users' | 'briefcase'
}

export interface TrustStripContent {
  eyebrow: string
  positioning: {
    headline: string
    description: string
  }
  segments: AudienceSegment[]
  stats: VerifiedStat[]
  partners: PartnerStripContent
}

/** Brief item 05: heading + whole-row grid for the partner logos (logos live in Admin → Đối tác). */
export interface PartnerStripContent {
  eyebrow: string
  title?: string
  description?: string
  phoneColumns: number
  phoneRows: number
  tabletColumns: number
  tabletRows: number
  desktopColumns: number
  desktopRows: number
  viewAll?: CmsLink
}

export interface ServiceTile {
  id: string
  title: string
  icon: (typeof SERVICE_ICON_KEYS)[number]
  color?: (typeof SERVICE_COLOR_KEYS)[number]
  note?: string
  href: string
}

export interface ServiceGroup {
  id: string
  label: string
  services: ServiceTile[]
}

export interface CoreServicesContent {
  eyebrow: string
  title: string
  groups: ServiceGroup[]
}

export interface EnterpriseMiceContent {
  badge: string
  title: string
  description: string
  story: string
  process: string[]
  proofStat: VerifiedStat
  image: CmsImage
  cta: CmsLink
  /** Dải ảnh sự kiện thật dưới khối MICE (chỉ ảnh, không tên khách hàng). */
  moments: {
    show: boolean
    label: string
    cta: CmsLink
    images: { src: string; alt: string }[]
  }
}

export interface AIAdvisorQuestion {
  id: 'budget' | 'groupSize' | 'preference'
  label: string
  placeholder: string
  options: { value: string; label: string }[]
}

export interface AIAdvisorContent {
  eyebrow: string
  title: string
  titleAccent: string
  description: string
  disclosureNote: string
  questions: AIAdvisorQuestion[]
  humanHandoffCta: CmsLink
}

export interface JourneyContent {
  id: string
  title: string
  country: string
  category: 'asia' | 'europe' | 'domestic'
  duration: string
  /** null = no confirmed public price ("Liên hệ báo giá"). */
  priceFrom?: number | null
  priceType: PriceType
  currency: 'VND'
  /**
   * Availability/departure-point/next-date all now live per departure
   * (see `types/tour-availability.ts`), not on the tour — a tour can
   * have departures in every status at once. `lib/tours/availability.ts`'s
   * `buildTourCardViewModel()` resolves which one the card actually
   * shows. Can be empty (a tour with no scheduled departures yet) —
   * the resolver handles that as an honest CHECKING state, not an error.
   */
  departures: TourDeparture[]
  reviewScore?: number
  reviewCount?: number
  image: CmsImage
  href: string
  matchTags: string[]
}

export interface FeaturedJourneysContent {
  eyebrow: string
  title: string
  titleAccent: string
  filters: { id: JourneyContent['category'] | 'all'; label: string }[]
  journeys: JourneyContent[]
  viewAllCta: CmsLink
}

export interface DestinationContent {
  id: string
  name: string
  tagline: string
  journeyCount?: number
  image: CmsImage
  href: string
}

export interface DestinationsContent {
  eyebrow: string
  title: string
  titleAccent: string
  destinations: DestinationContent[]
}

/**
 * Brief item 04: "Thông điệp từ lãnh đạo". Hidden until the message and the
 * photo are approved by leadership; `approved` is the switch in Admin.
 */
export interface LeaderMessageContent {
  approved: boolean
  category: string
  headline: string
  message: string
  signOff: string
  name: string
  jobTitle: string
  image?: CmsImage
}

/** Brief item 04: "Hành trình hình thành và phát triển". Years come from Admin → Cài đặt → Công ty. */
export interface BrandJourneyContent {
  category: string
  title: string
  description: string
  foundedLabel: string
  brandLabel: string
  image: CmsImage
  link: CmsLink
}

/** Brief item 04: "Năng lực tổ chức đoàn trong nước và quốc tế". Figures come from the stats strip. */
export interface BrandCapabilityContent {
  category: string
  title: string
  description: string
  images: CmsImageWithLabel[]
  showStats?: boolean
  link: CmsLink
}

export interface CmsImageWithLabel extends CmsImage {
  label?: string
}

export interface BrandCenterContent {
  eyebrow: string
  title: string
  description: string
  leaderMessage: LeaderMessageContent
  journey: BrandJourneyContent
  capability: BrandCapabilityContent
  cta: CmsLink
}

export interface FormOption {
  value: string
  label: string
}

export interface ConsultationTabContent {
  eyebrow: string
  label: string
  title: string
  description: string
  cta: CmsLink
  serviceOptions: FormOption[]
  groupSizeLabel: string
  groupSizePlaceholder: string
  nextSteps: string
}

export interface FinalCtaContent {
  title?: string
  corporate: ConsultationTabContent & {
    guestTypeLabel: string
    guestTypeOptions: FormOption[]
    extraInterestsLabel: string
    extraInterests: FormOption[]
  }
  individual: ConsultationTabContent
  /** Empty = hotline from Admin → Cài đặt. */
  phone?: string
  /** Empty = "Zalo tư vấn" from Admin → Cài đặt. */
  zaloHref?: string
}

/** Moving banner under the Hải Phòng teaser, beside the lead form. */
export interface SpotlightContent {
  show: boolean
  /** Read by screen readers only. */
  label: string
  slides: { badge: string; title: string; description: string; image: { src: string; alt: string }; video?: string; cta: CmsLink }[]
}

/** Texts around the running offers; the offers themselves come from Admin → Ưu đãi. */
export interface HomeDealsContent {
  show: boolean
  /** The block hides while fewer offers than this are running (1–3). */
  minDeals: number
  eyebrow: string
  title: string
  description: string
  ctaLabel: string
  zaloTitle: string
  zaloText: string
  zaloCtaLabel: string
}

export interface HomepageSeoContent {
  title: string
  description: string
  canonicalPath: string
  organizationName: string
  organizationLogo: string
  contactPhone: string
  contactEmail: string
  addressLocality: string
  addressCountry: string
}

export interface HomepageContent {
  hero: HeroContent
  trustStrip: TrustStripContent
  coreServices: CoreServicesContent
  enterpriseMice: EnterpriseMiceContent
  aiAdvisor: AIAdvisorContent
  featuredJourneys: FeaturedJourneysContent
  destinations: DestinationsContent
  brandCenter: BrandCenterContent
  finalCta: FinalCtaContent
  spotlight: SpotlightContent
  deals: HomeDealsContent
  seo: HomepageSeoContent
}

export type { ConfidenceLevel }
