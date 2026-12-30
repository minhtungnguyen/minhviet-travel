import { z } from 'zod'

/**
 * Runtime validation for content coming out of the CMS adapter. This is
 * the boundary Volume 02 Ch.18.2 requires ("validate external and form
 * data") — content is treated as untrusted input, not as a trusted
 * internal constant, even while the adapter still reads from a local
 * seed file.
 */

const cmsImageSchema = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
})

const cmsLinkSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
})

/** One choice in a lead-form dropdown/checkbox list. `value` is what the CRM, email and Telegram key on; keep it stable. */
const formOptionSchema = z.object({
  value: z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang'),
  label: z.string().min(1),
})

/** One tab of the consultation form ("Doanh nghiệp & đoàn thể" / "Khách lẻ & gia đình"). */
const consultationTabSchema = z.object({
  eyebrow: z.string().min(1),
  label: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  cta: cmsLinkSchema,
  /** "Nhu cầu quan tâm" choices for this tab on the homepage. Nothing is pre-selected. */
  serviceOptions: z.array(formOptionSchema).min(1).max(20),
  groupSizeLabel: z.string().min(1),
  groupSizePlaceholder: z.string(),
  /** Shown under the submit button and on the thank-you screen: what happens after sending. */
  nextSteps: z.string().min(1),
})

const verifiedStatSchema = z.object({
  id: z.string().min(1),
  value: z.number(),
  suffix: z.string().optional(),
  display: z.enum(['count', 'year']).optional(),
  /** Shown as written instead of `value` (e.g. "20 – 300", "24/7"). */
  valueText: z.string().trim().min(1).max(20).optional(),
  label: z.string().min(1),
  source: z.string().min(1),
  asOf: z.string().min(1),
})

const gridCount = (max: number) => z.number().int().min(1).max(max)

const partnerStripSchema = z.object({
  eyebrow: z.string().trim().min(1).max(80),
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  phoneColumns: gridCount(4),
  phoneRows: gridCount(6),
  tabletColumns: gridCount(6),
  tabletRows: gridCount(6),
  desktopColumns: gridCount(8),
  desktopRows: gridCount(6),
  /** Link to the full list (About page) shown under the grid. */
  viewAll: cmsLinkSchema.optional(),
})

const audienceSegmentSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  icon: z.enum(['building', 'landmark', 'users', 'briefcase']),
})

/**
 * Brief item 13: one service catalog. `id` doubles as the value of the
 * "Nhu cầu quan tâm" option in every consultation form, so keep ids
 * stable once leads exist. `color` picks the icon's colour family (all
 * icons share one line style, only the colour changes).
 */
export const SERVICE_ICON_KEYS = [
  'group',
  'briefcase',
  'sparkles',
  'building',
  'ship',
  'plane',
  'ticket',
  'globe',
  'hotel',
  'ferris',
  'map',
  'palm',
  'stamp',
  'shield',
  'car',
  'presentation',
] as const
export const SERVICE_COLOR_KEYS = ['blue', 'sky', 'teal', 'emerald', 'amber', 'orange', 'rose', 'violet', 'indigo'] as const

const serviceTileSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  icon: z.enum(SERVICE_ICON_KEYS),
  color: z.enum(SERVICE_COLOR_KEYS).optional(),
  /** One short line under the name, e.g. "Tư vấn theo yêu cầu". */
  note: z.string().trim().max(40).optional(),
  href: z.string().min(1),
})

const serviceGroupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  services: z.array(serviceTileSchema).min(1),
})

const aiAdvisorQuestionSchema = z.object({
  id: z.enum(['budget', 'groupSize', 'preference']),
  label: z.string().min(1),
  placeholder: z.string().min(1),
  options: z.array(z.object({ value: z.string().min(1), label: z.string().min(1) })).min(1),
})

/**
 * `tourAvailabilityStatusSchema` is intentionally separate from Tour
 * Detail's own availability enum (out of scope for this task) — see
 * `types/tour-availability.ts`'s file header for why the two don't share
 * a type. `null` is a valid, expected value (status not yet known),
 * never coerced to a default.
 */
const tourAvailabilityStatusSchema = z.enum(['AVAILABLE', 'LIMITED', 'CHECKING', 'SOLD_OUT', 'CLOSED'])

const tourDepartureSchema = z.object({
  id: z.string().min(1),
  tourId: z.string().min(1),
  departureDate: z.string().min(1),
  departurePoint: z.string().min(1),
  availabilityStatus: tourAvailabilityStatusSchema.nullable(),
  capacity: z.number().nonnegative().nullable(),
  bookedSeats: z.number().nonnegative().nullable(),
  availableSeats: z.number().nonnegative().nullable(),
  saleOpenAt: z.string().nullable(),
  saleCloseAt: z.string().nullable(),
  price: z.number().nonnegative().nullable(),
  currency: z.literal('VND'),
  isActive: z.boolean(),
})

const journeyContentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  country: z.string().min(1),
  category: z.enum(['asia', 'europe', 'domestic']),
  duration: z.string().min(1),
  /** null = no confirmed public price: the card shows "Liên hệ báo giá". */
  priceFrom: z.number().nonnegative().nullish(),
  priceType: z.enum(['estimate', 'confirmed']),
  currency: z.literal('VND'),
  departures: z.array(tourDepartureSchema),
  reviewScore: z.number().min(0).max(5).optional(),
  reviewCount: z.number().nonnegative().optional(),
  image: cmsImageSchema,
  href: z.string().min(1),
  matchTags: z.array(z.string()),
})

const destinationContentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tagline: z.string().min(1),
  /** Only shown when set: a count must come from the real tour list. */
  journeyCount: z.number().nonnegative().optional(),
  image: cmsImageSchema,
  href: z.string().min(1),
})

// Brief item 04 "Hành trình và năng lực Minh Việt Travel".
const leaderMessageSchema = z.object({
  /** Off until leadership approves the text and the photo. */
  approved: z.boolean(),
  category: z.string().min(1),
  /** Short pull quote shown large. */
  headline: z.string(),
  /** Full letter; a blank line starts a new paragraph. */
  message: z.string(),
  signOff: z.string(),
  name: z.string(),
  jobTitle: z.string(),
  image: cmsImageSchema.optional(),
})

const brandJourneySchema = z.object({
  category: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  foundedLabel: z.string().min(1),
  brandLabel: z.string().min(1),
  image: cmsImageSchema,
  link: cmsLinkSchema,
})

const brandCapabilitySchema = z.object({
  category: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  images: z.array(cmsImageSchema.extend({ label: z.string().optional() })).min(1).max(4),
  /** Repeat the stats strip figures in this card. */
  showStats: z.boolean().optional(),
  link: cmsLinkSchema,
})

const mp4LinkSchema = z
  .string()
  .trim()
  .regex(/^(\/(?!\/)|https:\/\/)\S+\.mp4$/i, 'Link video phải bắt đầu bằng / hoặc https:// và kết thúc bằng .mp4')

export const homepageContentSchema = z.object({
  hero: z.object({
    eyebrow: z.string().min(1),
    headline: z.string().min(1),
    headlineAccent: z.string().min(1),
    subhead: z.string().min(1),
    primaryCta: cmsLinkSchema,
    secondaryCta: cmsLinkSchema,
    scenes: z
      .array(
        z.object({
          image: z.object({ src: z.string().min(1), alt: z.string().min(1) }),
          video: mp4LinkSchema.optional(),
        }),
      )
      .min(1)
      .max(4),
    proofStat: verifiedStatSchema,
  }),
  trustStrip: z.object({
    eyebrow: z.string().min(1),
    positioning: z.object({
      headline: z.string().min(1),
      description: z.string().min(1),
    }),
    segments: z.array(audienceSegmentSchema).min(1),
    stats: z.array(verifiedStatSchema).min(1),
    /**
     * Brief item 05: the partner logo strip. Logos themselves come from
     * Admin → Đối tác; this only holds the heading and the grid. Each
     * screen size shows whole rows only (no half-empty last row).
     */
    partners: partnerStripSchema,
  }),
  coreServices: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    groups: z.array(serviceGroupSchema).min(1),
  }),
  enterpriseMice: z.object({
    badge: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    story: z.string().min(1),
    process: z.array(z.string().min(1)).min(1),
    proofStat: verifiedStatSchema,
    image: cmsImageSchema,
    cta: cmsLinkSchema,
    /**
     * Dải ảnh sự kiện thật ngay dưới khối MICE: chỉ ảnh, không ghi tên
     * khách hàng. Tắt `show` để ẩn cả dải.
     */
    moments: z.object({
      show: z.boolean(),
      label: z.string().min(1).max(60),
      cta: cmsLinkSchema,
      images: z.array(z.object({ src: z.string().min(1), alt: z.string().min(1) })).min(3).max(10),
    }),
  }),
  aiAdvisor: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    titleAccent: z.string().min(1),
    description: z.string().min(1),
    disclosureNote: z.string().min(1),
    questions: z.array(aiAdvisorQuestionSchema).min(1),
    humanHandoffCta: cmsLinkSchema,
  }),
  featuredJourneys: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    titleAccent: z.string().min(1),
    filters: z
      .array(z.object({ id: z.enum(['all', 'asia', 'europe', 'domestic']), label: z.string() }))
      .min(1),
    journeys: z.array(journeyContentSchema).min(1),
    viewAllCta: cmsLinkSchema,
  }),
  destinations: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    titleAccent: z.string().min(1),
    destinations: z.array(destinationContentSchema).min(1),
  }),
  brandCenter: z.object({
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    leaderMessage: leaderMessageSchema,
    journey: brandJourneySchema,
    capability: brandCapabilitySchema,
    cta: cmsLinkSchema,
  }),
  finalCta: z.object({
    /** Optional title above the two tabs (homepage only), e.g. "Bạn muốn thiết kế chuyến đi như thế nào?". */
    title: z.string().optional(),
    corporate: consultationTabSchema.extend({
      /** Brief item 08: who the group is (Việt Nam staff, Japanese/Korean/... experts). Empty list = field hidden. */
      guestTypeLabel: z.string().min(1),
      guestTypeOptions: z.array(formOptionSchema).max(12),
      /** Brief item 08: golf, stay, food... always offered as "tư vấn / thiết kế theo yêu cầu". Empty list = hidden. */
      extraInterestsLabel: z.string().min(1),
      extraInterests: z.array(formOptionSchema).max(12),
    }),
    individual: consultationTabSchema,
    /** Optional override. Empty = the hotline in Admin → Cài đặt → Công ty (same number as header, footer, contact bar). */
    phone: z.string().optional(),
    /** Optional override. Empty = "Zalo tư vấn" in Admin → Cài đặt (same link as the contact bar and /contact). */
    zaloHref: z.string().optional(),
  }),
  /** Texts around the running offers (the offers come from Admin → Ưu đãi). */
  deals: z.object({
    show: z.boolean(),
    /** The block hides while fewer offers than this are running. */
    minDeals: z.number().int().min(1).max(3),
    eyebrow: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    ctaLabel: z.string().min(1),
    zaloTitle: z.string().min(1),
    zaloText: z.string().min(1),
    zaloCtaLabel: z.string().min(1),
  }),
  /** Moving banner under the Hải Phòng teaser, beside the lead form (owner 30/12/2026). */
  spotlight: z.object({
    show: z.boolean(),
    label: z.string().min(1),
    slides: z
      .array(
        z.object({
          badge: z.string().min(1).max(40),
          title: z.string().min(1).max(90),
          description: z.string().min(1).max(180),
          image: z.object({ src: z.string().min(1), alt: z.string().min(1) }),
          video: mp4LinkSchema.optional(),
          cta: cmsLinkSchema,
        }),
      )
      .min(1)
      .max(5),
  }),
  seo: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    canonicalPath: z.string().min(1),
    organizationName: z.string().min(1),
    organizationLogo: z.string().min(1),
    contactPhone: z.string().min(1),
    contactEmail: z.string().min(1),
    addressLocality: z.string().min(1),
    addressCountry: z.string().min(1),
  }),
})

export const aiAdvisorInputSchema = z.object({
  budget: z.string().min(1, 'Vui lòng chọn ngân sách dự kiến'),
  groupSize: z.string().min(1, 'Vui lòng chọn quy mô đoàn'),
  preference: z.string().min(1, 'Vui lòng chọn ưu tiên điểm đến'),
})

export const leadFormSchema = z.object({
  intent: z.enum(['corporate', 'individual']),
  fullName: z.string().min(2, 'Vui lòng nhập họ tên đầy đủ'),
  organization: z.string().optional(),
  email: z.string().email('Email không hợp lệ'),
  phone: z.string().min(8, 'Số điện thoại không hợp lệ'),
  serviceInterest: z.string().min(1, 'Vui lòng chọn nhu cầu quan tâm'),
  message: z.string().optional(),
  aiContext: z.string().optional(),
})

export const newsletterSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
})

export type LeadFormInput = z.infer<typeof leadFormSchema>
export type NewsletterInput = z.infer<typeof newsletterSchema>
