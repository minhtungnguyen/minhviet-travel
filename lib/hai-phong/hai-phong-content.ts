import { z } from 'zod'
import { parseYouTubeUrl } from '@/modules/content/domain/external-media'

/**
 * Everything on /kham-pha-hai-phong (brief item 07) and the homepage entry
 * block (item 06, right column of the consultation section), edited in
 * Admin → Nội dung trang → Khám phá Hải Phòng (cms_pages slug `hai-phong`).
 * The homepage reads `teaser` from this same document, so one edit changes
 * both places.
 *
 * Source: Minh Việt's "Bộ sản phẩm du lịch mẫu liên tuyến Dòng chảy di sản"
 * (30/11/2026). Rules from the brief, do not undo:
 * - No public prices: the document's "giá dự kiến" are internal estimates.
 * - Hotels, cruises, golf, language support: named only once Minh Việt
 *   confirms them; until then "theo yêu cầu" / generic wording.
 * - No claim that the city (Sở, UBND) partners, sponsors or approved this.
 * - UNESCO titles written with their official names.
 * - Only photos taken in Hải Phòng.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })
const formOption = z.object({
  value: z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang'),
  label: text(80),
})

export const haiPhongContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  /** Homepage block (brief item 06): short on purpose, the page holds the full text. */
  teaser: z.object({
    eyebrow: text(60),
    title: text(120),
    description: text(300),
    image,
    cta: link,
  }),
  hero: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(500),
    image,
    primaryCta: link,
    secondaryCta: link,
  }),
  intro: z.object({
    eyebrow: text(60),
    title: text(160),
    body: text(1500),
    /** Who made this chuyên đề. Never name a government body as partner. */
    note: text(400),
  }),
  heritage: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ name: text(200), recognition: text(120), description: text(400) })).max(4),
  }),
  /** The three ways in: Di sản & văn hóa · Phố cảng & ẩm thực · Biển đảo & nghỉ dưỡng. */
  routes: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    items: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9-]+$/),
          title: text(80),
          description: text(400),
          image,
          gallery: z.array(image).max(4),
          places: z.array(text(80)).max(8),
          /** Tin tức category this route links to; empty = no link. Hidden while it has no article. */
          newsCategorySlug: z.string().trim().regex(/^[a-z0-9-]*$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang'),
        }),
      )
      .min(1)
      .max(4),
  }),
  itineraries: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    /** Shown instead of a price. */
    priceNote: text(200),
    items: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9-]+$/),
          duration: text(40),
          name: text(120),
          subtitle: text(200),
          audience: text(300),
          image,
          days: z.array(z.object({ label: text(60), title: text(120), stops: z.array(text(300)).min(1).max(8) })).min(1).max(5),
          highlights: z.array(text(120)).max(6),
          cta: link,
        }),
      )
      .min(1)
      .max(6),
  }),
  /**
   * Sample tours after the itineraries (owner 29/12/2026). Only the wording is
   * here: the tours are the programmes of region "Hải Phòng – Cát Bà" in
   * Admin → Tour đoàn thiết kế riêng, so a new one appears by itself.
   */
  programs: z.object({
    /** Tắt thì khối ẩn hẳn. */
    enabled: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    description: z.string().trim().max(400),
    allLabel: text(40),
    /** Số thẻ hiện lúc đầu, còn lại mở bằng nút xem thêm. */
    initialCount: z.number().int().min(3).max(12),
    /** {n} = số chương trình còn lại. */
    moreLabel: text(60).refine((v) => v.includes('{n}'), 'Giữ {n} trong câu, web thay bằng số chương trình còn lại'),
    libraryLabel: text(80),
  }),
  /** Video block after the itineraries (owner 28/12/2026). A slot shows once its YouTube link is pasted; no link at all = no section. */
  videos: z.object({
    /** Tắt thì khối ẩn hẳn. */
    enabled: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    description: z.string().trim().max(400),
    allLabel: text(40),
    topics: z
      .array(
        z.object({
          title: text(60),
          description: z.string().trim().max(300),
          clips: z
            .array(
              z.object({
                youtubeUrl: z
                  .string()
                  .trim()
                  .max(300)
                  .refine((v) => v === '' || parseYouTubeUrl(v) !== null, 'Hãy dán link của một video YouTube (vd. https://youtu.be/…)'),
                clipTitle: z.string().trim().max(160),
                description: z.string().trim().max(400),
                credit: z.string().trim().max(160),
                cover: image.optional(),
              }),
            )
            .max(8),
        }),
      )
      .min(1)
      .max(4),
  }),
  /** Tin tức block after the videos (owner 28/12/2026). Articles come from the category, never from here. */
  news: z.object({
    /** Tắt thì khối ẩn hẳn. */
    enabled: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    description: z.string().trim().max(400),
    /** Đường dẫn chuyên mục cha trong Admin → Tin tức → Chuyên mục. */
    categorySlug: z.string().trim().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang'),
    /** Số bài tối đa mỗi lần xem (3–9). */
    limit: z.number().int().min(3).max(9),
    allLabel: text(40),
    moreLabel: text(60),
    /** Link under each of the three routes; the category name follows it. */
    routeLinkLabel: text(60),
  }),
  /** Brief item 08: organisations and foreign experts. */
  business: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(500),
    audiences: z.array(z.object({ title: text(80), description: text(300) })).max(4),
    servicesTitle: text(120),
    services: z.array(z.object({ title: text(80), description: text(300) })).max(8),
    note: text(300),
    cta: link,
  }),
  consult: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    /** "Nhu cầu quan tâm" choices on this page's form. */
    serviceOptions: z.array(formOption).min(1).max(12),
  }),
})

export type HaiPhongContent = z.infer<typeof haiPhongContentSchema>

const IMG = '/images/hai-phong'
const emptyClip = { youtubeUrl: '', clipTitle: '', description: '', credit: '' }

export const haiPhongContentSeed: HaiPhongContent = {
  seo: {
    title: 'Khám phá Hải Phòng: Dòng chảy di sản, nhịp sống phố cảng | Minh Việt Travel',
    description:
      'Hành trình 1 ngày, 2 ngày 1 đêm và 3 ngày 2 đêm qua Côn Sơn – Kiếp Bạc, nội đô Hải Phòng, Đồ Sơn, Cát Bà và vịnh Lan Hạ. Minh Việt Travel thiết kế và tổ chức cho đoàn, gia đình và khách quốc tế.',
  },
  teaser: {
    eyebrow: 'Chuyên đề Hải Phòng',
    title: 'Khám phá Hải Phòng — Dòng chảy di sản, nhịp sống phố cảng',
    description:
      'Từ đền chùa Côn Sơn – Kiếp Bạc, phố cũ bên sông Tam Bạc đến vịnh Lan Hạ: ba lối khám phá và các hành trình 1 đến 3 ngày do Minh Việt Travel thiết kế.',
    image: { src: `${IMG}/cau-hoang-van-thu-dem.webp`, alt: 'Cầu Hoàng Văn Thụ bắc qua sông Cấm, Hải Phòng về đêm' },
    cta: { label: 'Xem chuyên đề Hải Phòng', href: '/kham-pha-hai-phong' },
  },
  hero: {
    eyebrow: 'Chuyên đề Hải Phòng',
    title: 'Khám phá Hải Phòng — Dòng chảy di sản, nhịp sống phố cảng',
    description:
      'Một thành phố có cả di sản thế giới, phố cảng nhộn nhịp và biển đảo. Minh Việt Travel nối những điểm đó thành hành trình 1 ngày, 2 ngày 1 đêm và 3 ngày 2 đêm.',
    image: { src: `${IMG}/cau-hoang-van-thu-toan-canh.webp`, alt: 'Cầu Hoàng Văn Thụ và nút giao bên sông Cấm, toàn cảnh nội đô Hải Phòng' },
    primaryCta: { label: 'Xem các hành trình', href: '#hanh-trinh' },
    secondaryCta: { label: 'Nhận tư vấn', href: '#tu-van' },
  },
  intro: {
    eyebrow: 'Dòng chảy di sản',
    title: 'Đi một mạch từ đền chùa xứ Đông ra tới biển',
    body:
      'Tuyến đi bắt đầu ở phía tây thành phố với Côn Sơn – Kiếp Bạc, qua Văn Miếu Mao Điền, vào nội đô với Nhà hát Lớn, đền Nghè, những con phố kiến trúc Pháp, rồi ra bán đảo Đồ Sơn, đảo Cát Bà và vịnh Lan Hạ.\n\nMỗi hành trình được sắp xếp để đoàn không phải đi vội: ngày đầu cho di sản, buổi tối cho phố và ẩm thực, hôm sau cho biển. Lịch trình có thể rút gọn hoặc kéo dài theo thời gian và mục tiêu của từng đoàn.',
    note: 'Chuyên đề do Minh Việt Travel xây dựng, hưởng ứng định hướng phát triển du lịch Hải Phòng đến năm 2030.',
  },
  heritage: {
    eyebrow: 'Di sản thế giới trên hành trình',
    title: 'Hai di sản thế giới trong một chuyến đi',
    items: [
      {
        name: 'Quần thể di tích và danh thắng Yên Tử – Vĩnh Nghiêm, Côn Sơn – Kiếp Bạc',
        recognition: 'Di sản văn hóa thế giới (UNESCO, 2025)',
        description: 'Hành trình ghé chùa Côn Sơn, Giếng Ngọc, đền thờ Nguyễn Trãi và đền Kiếp Bạc.',
      },
      {
        name: 'Vịnh Hạ Long – Quần đảo Cát Bà',
        recognition: 'Di sản thiên nhiên thế giới (UNESCO, 2023)',
        description: 'Ngủ đêm trên vịnh Lan Hạ, chèo kayak, thăm làng chài và làng cổ Việt Hải.',
      },
    ],
  },
  routes: {
    eyebrow: 'Ba lối khám phá',
    title: 'Chọn cách bạn muốn gặp Hải Phòng',
    description: 'Mỗi lối là một nhóm điểm đến có thể ghép vào hành trình của đoàn.',
    items: [
      {
        id: 'di-san-van-hoa',
        title: 'Di sản & văn hóa',
        description:
          'Đền chùa Côn Sơn – Kiếp Bạc, Văn Miếu Mao Điền, đền Nghè thờ nữ tướng Lê Chân và những công trình kiến trúc Pháp giữa nội đô.',
        image: { src: `${IMG}/thap-tuong-long-do-son.webp`, alt: 'Tháp Tường Long trên đồi ở Đồ Sơn, Hải Phòng' },
        gallery: [
          { src: `${IMG}/con-son-tu-tren-cao.webp`, alt: 'Chùa Côn Sơn nhìn từ trên cao' },
          { src: `${IMG}/ga-hai-phong.webp`, alt: 'Ga Hải Phòng với kiến trúc Pháp' },
          { src: `${IMG}/buu-dien-hai-phong.webp`, alt: 'Bưu điện Hải Phòng về đêm' },
        ],
        newsCategorySlug: 'den-chua-phia-tay-hai-phong',
        places: ['Côn Sơn – Kiếp Bạc', 'Văn Miếu Mao Điền', 'Đền Nghè', 'Nhà hát Lớn', 'Bảo tàng Hải Phòng', 'Tháp Tường Long'],
      },
      {
        id: 'pho-cang-am-thuc',
        title: 'Phố cảng & ẩm thực',
        description:
          'Dạo phố đi bộ trung tâm, bến Tam Bạc lên đèn, ngắm sông Cấm về đêm và ăn những món chỉ Hải Phòng mới đúng vị: bánh đa cua, nem cua bể, bánh mì cay.',
        image: { src: `${IMG}/song-tam-bac-hoang-hon.webp`, alt: 'Sông Tam Bạc lúc hoàng hôn giữa phố cũ Hải Phòng' },
        gallery: [
          { src: `${IMG}/banh-da-cua.webp`, alt: 'Bánh đa cua Hải Phòng với chả lá lốt, tôm và rau' },
          { src: `${IMG}/nem-cua-be.webp`, alt: 'Nem cua bể Hải Phòng ăn kèm rau sống' },
          { src: `${IMG}/banh-da-cua-cua-dong.webp`, alt: 'Bánh đa cua bên mâm cua, tôm và chả' },
        ],
        newsCategorySlug: 'hai-phong-foodtour',
        places: ['Phố đi bộ trung tâm', 'Bến Tam Bạc', 'Sông Cấm về đêm', 'Bánh đa cua', 'Nem cua bể', 'Bánh mì cay'],
      },
      {
        id: 'bien-dao-nghi-duong',
        title: 'Biển đảo & nghỉ dưỡng',
        description:
          'Bán đảo Đồ Sơn, đảo Cát Bà và vịnh Lan Hạ: ngủ đêm trên du thuyền, chèo kayak qua hang Sáng – Tối, thăm làng chài Cái Bèo và làng cổ Việt Hải.',
        image: { src: `${IMG}/vinh-lan-ha.webp`, alt: 'Vịnh Lan Hạ và làng chài nhìn từ trên cao' },
        gallery: [
          { src: `${IMG}/lang-chai-cai-beo.webp`, alt: 'Làng chài Cái Bèo trên vịnh, Cát Bà' },
          { src: `${IMG}/bai-tam-cat-ba.webp`, alt: 'Bãi tắm trên đảo Cát Bà' },
          { src: `${IMG}/hai-dang-hon-dau.webp`, alt: 'Hải đăng Hòn Dáu, Đồ Sơn' },
        ],
        newsCategorySlug: 'check-in-cat-ba',
        places: ['Vịnh Lan Hạ', 'Đảo Cát Bà', 'Làng chài Cái Bèo', 'Làng cổ Việt Hải', 'Đồ Sơn', 'Đảo Hòn Dáu'],
      },
    ],
  },
  itineraries: {
    eyebrow: 'Hành trình gợi ý',
    title: 'Ba hành trình, từ một ngày đến ba ngày',
    description:
      'Lịch trình dưới đây là khung tham khảo. Minh Việt điều chỉnh điểm đến, khách sạn và nhịp đi theo từng đoàn.',
    priceNote: 'Giá theo số khách, ngày đi và hạng dịch vụ. Gửi yêu cầu để nhận báo giá.',
    items: [
      {
        id: 'mot-ngay',
        duration: '1 ngày',
        name: 'Dòng chảy Di sản & Văn hiến',
        subtitle: 'Côn Sơn – Kiếp Bạc, Văn Miếu Mao Điền và trung tâm Hải Phòng',
        audience: 'Trường học, cơ quan, đoàn thể, hội cựu chiến binh, người cao tuổi.',
        image: { src: `${IMG}/con-son-tu-tren-cao.webp`, alt: 'Chùa Côn Sơn nhìn từ trên cao' },
        days: [
          {
            label: 'Trong ngày',
            title: 'Di sản xứ Đông và nội đô',
            stops: [
              'Sáng: xe đón đoàn tại nội đô Hải Phòng hoặc Hà Nội.',
              'Dâng hương, nghe thuyết minh tại Côn Sơn – Kiếp Bạc: chùa Côn Sơn, Giếng Ngọc, đền thờ Nguyễn Trãi, đền Kiếp Bạc.',
              'Trưa: Văn Miếu Mao Điền, ăn trưa đặc sản, trải nghiệm viết thư pháp, xin chữ.',
              'Chiều: đền Nghè, Bảo tàng Hải Phòng, Nhà hát Lớn, phố đi bộ trung tâm; mua đặc sản (bánh đa cua, nem cua bể, trà hoa cúc).',
              'Khoảng 17h: xe đưa đoàn về điểm đón.',
            ],
          },
        ],
        highlights: ['Hoạt động tìm hiểu lịch sử cho học sinh, đoàn thể', 'Trải nghiệm thư pháp tại Văn Miếu Mao Điền'],
        cta: { label: 'Nhận tư vấn hành trình 1 ngày', href: '#tu-van' },
      },
      {
        id: 'hai-ngay-mot-dem',
        duration: '2 ngày 1 đêm',
        name: 'Di sản – Đô thị – Biển đêm',
        subtitle: 'Di sản xứ Đông, Nhà hát Lớn, phố đêm và biển Đồ Sơn',
        audience: 'Đoàn doanh nghiệp (hội nghị kết hợp nghỉ dưỡng), nhóm gia đình đi cuối tuần.',
        image: { src: `${IMG}/hai-dang-hon-dau.webp`, alt: 'Hải đăng Hòn Dáu, Đồ Sơn' },
        days: [
          {
            label: 'Ngày 1',
            title: 'Di sản và phố đêm',
            stops: [
              'Sáng: Côn Sơn – Kiếp Bạc và quần thể An Phụ – Kính Chủ – Nhẫm Dương.',
              'Chiều: nhận phòng khách sạn 4–5 sao trung tâm Hải Phòng (Mercure, Pearl River, Pullman hoặc Nikko). Đoàn MICE tổ chức hội nghị, kết nối giao thương; đoàn khác đi food tour (bánh mì cay, dừa dầm, bún cá cay).',
              'Tối: ăn hải sản, xem biểu diễn ở Nhà hát Lớn hoặc dạo phố đi bộ, ngắm sông Cấm về đêm.',
            ],
          },
          {
            label: 'Ngày 2',
            title: 'Biển Đồ Sơn',
            stops: [
              'Sáng: bán đảo Đồ Sơn, Bến Nghiêng, đảo Hòn Dáu, dinh Bảo Đại, khu du lịch Đồi Rồng.',
              'Trưa: hải sản Đồ Sơn.',
              'Chiều: ghé điểm giới thiệu sản phẩm OCOP Hải Phòng mua quà, xe đưa đoàn về.',
            ],
          },
        ],
        highlights: ['Có thể ghép hội nghị hoặc gala cho đoàn doanh nghiệp', 'Một buổi tối trọn cho phố và ẩm thực'],
        cta: { label: 'Nhận tư vấn hành trình 2N1Đ', href: '#tu-van' },
      },
      {
        id: 'ba-ngay-hai-dem',
        duration: '3 ngày 2 đêm',
        name: 'Kỳ quan Di sản Xanh & Nghỉ dưỡng',
        subtitle: 'Hai di sản thế giới, một đêm trên du thuyền vịnh Lan Hạ',
        audience: 'Khách nội địa muốn nghỉ dưỡng cao cấp (bay thẳng tới sân bay Cát Bi) và đoàn khách quốc tế.',
        image: { src: `${IMG}/vinh-lan-ha.webp`, alt: 'Vịnh Lan Hạ và làng chài nhìn từ trên cao' },
        days: [
          {
            label: 'Ngày 1',
            title: 'Chạm ngõ di sản văn hóa',
            stops: [
              'Đón đoàn tại sân bay Cát Bi hoặc Hà Nội, tham quan Côn Sơn – Kiếp Bạc.',
              'Nhận phòng khách sạn 5 sao trung tâm Hải Phòng (Sheraton, Pullman hoặc Nikko), ăn tối đặc sản, xem biểu diễn ở Nhà hát Lớn.',
            ],
          },
          {
            label: 'Ngày 2',
            title: 'Vịnh Lan Hạ',
            stops: [
              'Ra bến Cát Hải, đi cáp treo Sun World Cát Bà vượt biển sang đảo, di chuyển trên đảo bằng xe điện.',
              'Lên du thuyền 5 sao nghỉ đêm trên vịnh Lan Hạ (Heritage Bình Chuẩn, Mon Chéri, La Regina hoặc Orchid): chèo kayak, khám phá hang Sáng – Tối, tiệc trà hoàng hôn.',
            ],
          },
          {
            label: 'Ngày 3',
            title: 'Làng cổ và quà Hải Phòng',
            stops: [
              'Tập thái cực quyền trên boong tàu, đạp xe hoặc đi xe điện thăm làng cổ Việt Hải.',
              'Ăn trưa hải sản ở bến Gót, về nội đô thăm đền Nghè, mua quà OCOP, xe đưa đoàn ra sân bay Cát Bi.',
            ],
          },
        ],
        highlights: ['Một đêm trên du thuyền vịnh Lan Hạ', 'Hai di sản thế giới trong cùng hành trình'],
        cta: { label: 'Nhận tư vấn hành trình 3N2Đ', href: '#tu-van' },
      },
    ],
  },
  programs: {
    enabled: true,
    eyebrow: 'Tour mẫu tại Hải Phòng',
    title: 'Chọn một tour mẫu, Minh Việt chỉnh theo đoàn của bạn',
    description:
      'Lịch trình chi tiết từ Đông sang Tây Hải Phòng, cho khách vừa đến thành phố và cho đoàn ngay tại Hải Phòng. Bấm vào từng tour để xem giờ giấc, dịch vụ và gửi yêu cầu báo giá.',
    allLabel: 'Tất cả',
    initialCount: 6,
    moreLabel: 'Xem thêm {n} tour mẫu',
    libraryLabel: 'Xem cả tour mẫu ngoài Hải Phòng',
  },
  videos: {
    enabled: true,
    eyebrow: 'Hải Phòng qua ống kính',
    title: 'Ngắm Hải Phòng trước khi đặt chân tới',
    description: 'Cảnh đẹp từ phố tới biển, những món ăn đường phố và nhịp sống của người Hải Phòng.',
    allLabel: 'Tất cả',
    topics: [
      { title: 'Cảnh đẹp', description: 'Vịnh Lan Hạ, Cát Bà, Đồ Sơn và phố cảng lúc lên đèn.', clips: [emptyClip, emptyClip, emptyClip] },
      { title: 'Foodtour', description: 'Bánh đa cua, nem cua bể, bánh mì cay và những quán quen của người Hải Phòng.', clips: [emptyClip, emptyClip, emptyClip] },
      { title: 'Đời sống & con người', description: 'Chợ sớm, bến sông, làng chài và những người giữ nhịp phố cảng.', clips: [emptyClip, emptyClip, emptyClip] },
    ],
  },
  news: {
    enabled: true,
    eyebrow: 'Tin tức Hải Phòng',
    title: 'Đọc thêm trước khi lên đường',
    description: 'Sự kiện mới, món ngon, góc check in Cát Bà và chuyện đền chùa phía Tây thành phố.',
    categorySlug: 'hai-phong',
    limit: 6,
    allLabel: 'Tất cả',
    moreLabel: 'Xem tất cả',
    routeLinkLabel: 'Đọc bài:',
  },
  business: {
    eyebrow: 'Doanh nghiệp & chuyên gia nước ngoài',
    title: 'Chương trình riêng cho doanh nghiệp và chuyên gia nước ngoài tại Hải Phòng',
    description:
      'Doanh nghiệp gửi nhu cầu về đoàn, hội nghị hoặc chương trình cho chuyên gia Nhật Bản, Hàn Quốc, Đài Loan, Trung Quốc đang làm việc tại Hải Phòng. Minh Việt tư vấn và thiết kế theo yêu cầu.',
    audiences: [
      { title: 'Đoàn doanh nghiệp & MICE', description: 'Hội nghị kết hợp tham quan, gala, kết nối giao thương, du lịch khen thưởng.' },
      {
        title: 'Chuyên gia & khách nước ngoài',
        description: 'Chương trình cuối tuần, đón người thân sang thăm, giới thiệu thành phố cho chuyên gia mới đến.',
      },
      { title: 'Đối tác lữ hành', description: 'Cung ứng dịch vụ mặt đất tại Hải Phòng cho đoàn khách quốc tế của đối tác.' },
    ],
    servicesTitle: 'Có thể tư vấn, thiết kế theo yêu cầu',
    services: [
      { title: 'Golf', description: 'Gợi ý sân và lịch chơi theo nhóm.' },
      { title: 'Lưu trú', description: 'Khách sạn, căn hộ dịch vụ ngắn và dài ngày.' },
      { title: 'Ẩm thực', description: 'Bữa ăn đặc sản, food tour, thực đơn theo khẩu vị đoàn.' },
      { title: 'Nghỉ dưỡng & chăm sóc sức khỏe', description: 'Nghỉ dưỡng biển đảo, spa và các hoạt động thư giãn.' },
      { title: 'Hoạt động buổi tối', description: 'Nhà hát, phố đêm, du thuyền ngắm sông, tiệc riêng.' },
    ],
    note: 'Nhà cung cấp, giá và hỗ trợ ngôn ngữ được xác nhận theo từng chương trình.',
    cta: { label: 'Gửi nhu cầu của doanh nghiệp', href: '#tu-van' },
  },
  consult: {
    eyebrow: 'Nhận tư vấn',
    title: 'Bạn muốn đi Hải Phòng theo hành trình nào?',
    description: 'Chọn một hành trình hoặc mô tả nhu cầu, chuyên viên Minh Việt sẽ gọi lại để thiết kế lịch trình và báo giá.',
    serviceOptions: [
      { value: 'hai-phong-1-ngay', label: 'Hải Phòng: hành trình 1 ngày' },
      { value: 'hai-phong-2n1d', label: 'Hải Phòng: hành trình 2 ngày 1 đêm' },
      { value: 'hai-phong-3n2d', label: 'Hải Phòng: hành trình 3 ngày 2 đêm' },
      { value: 'foreign-experts', label: 'Chương trình cho chuyên gia nước ngoài' },
      { value: 'mice', label: 'Hội nghị, sự kiện tại Hải Phòng' },
      { value: 'hai-phong-custom', label: 'Thiết kế hành trình Hải Phòng riêng' },
    ],
  },
}
