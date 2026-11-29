import type { ShowroomSource } from '@/lib/showroom/schema'

/**
 * Public pages the facts on /combo and /ve-vui-choi were checked against
 * (2026-11-29). Operators' own pages first, then press and tourism portals.
 * When a fact changes, update it here and in the product, never only one.
 */
const CHECKED = '2026-11-29'

export const SOURCES = {
  sunWorldHaLong: { label: 'Sun World Hạ Long (trang giới thiệu chính thức)', url: 'https://sunworld.vn/en/ha-long/about-us', checkedAt: CHECKED },
  baoDauTuHaLong2016: {
    label: 'Báo Đầu Tư, 26/06/2016: khánh thành Cáp treo Nữ Hoàng và Vòng quay Mặt Trời',
    url: 'https://baodautu.vn/sungroup-khanh-thanh-cap-treo-nu-hoang-va-vong-quay-mat-troi-dat-2-ky-luc-guiness-tai-quang-ninh-d47423.html',
    checkedAt: CHECKED,
  },
  sggpCatBaCable2020: {
    label: 'Báo SGGP, 06/06/2020: khai trương cáp treo Cát Hải – Phù Long',
    url: 'https://www.sggp.org.vn/sun-group-khai-truong-tuyen-cap-treo-3-day-hien-dai-tai-cat-ba-post557858.html',
    checkedAt: CHECKED,
  },
  sunWorldCatBa: {
    label: 'Sun World Cát Bà (bài giới thiệu chính thức, 04/08/2025)',
    url: 'https://sunworld.vn/en/cat-ba/activities/sun-world-cat-ba-new-entertainment-paradise-in-lan-ha-bay-6937',
    checkedAt: CHECKED,
  },
  sunWorldFansipan: { label: 'Sun World Fansipan Legend (trang giới thiệu chính thức)', url: 'https://sunworld.vn/en/fansipan/about-us', checkedAt: CHECKED },
  sunWorldHonThomBaNa: {
    label: 'Sun World, 26/02/2026: cáp treo Hòn Thơm và Bà Nà',
    url: 'https://sunworld.vn/en/sunworld-news/hon-thom-and-ba-na-cable-cars-named-among-asias-most-spectacular-scenic-rides-17281',
    checkedAt: CHECKED,
  },
  daNangBaNa: {
    label: 'Cổng du lịch Đà Nẵng (Danang Fantasticity): Sun World Ba Na Hills',
    url: 'https://danangfantasticity.com/sun-world-ba-na-hills-3',
    checkedAt: CHECKED,
  },
  vinWondersAbout: { label: 'VinWonders (trang giới thiệu chính thức)', url: 'https://vinwonders.com/vi/about-us/', checkedAt: CHECKED },
  vinWondersAttractions: {
    label: 'VinWonders, 20/04/2025: các điểm vui chơi của VinWonders',
    url: 'https://vinwonders.com/en/wonderpedia/news/vinwonders-attractions/',
    checkedAt: CHECKED,
  },
  haLongRoutes: {
    label: 'Sun Paradise Land, 01/10/2026: các tuyến tham quan vịnh Hạ Long',
    url: 'https://sunparadiseland.com/SunParadiseLandQuangNinh/tin-tuc/cac-tuyen-tham-quan-vinh-ha-long-pho-bien-va-gia-ve-chi-tiet-31046',
    checkedAt: CHECKED,
  },
  vinWondersHaLong: {
    label: 'VinWonders, 31/07/2025: cẩm nang vịnh Hạ Long',
    url: 'https://vinwonders.com/vi/wonderpedia/news/vinh-ha-long-quang-ninh/',
    checkedAt: CHECKED,
  },
} satisfies Record<string, ShowroomSource>

/** Added 2026-11-29 for the park showcase (Vé vui chơi → vevuichoi.vn). */
export const PARK_SOURCES = {
  sunWorldBaDen: { label: 'Sun World Bà Đen (trang chính thức)', url: 'https://sunworld.vn/vi/ba-den', checkedAt: '2026-11-29' },
  sunWorldSamSon: { label: 'Sun World Sầm Sơn (trang chính thức)', url: 'https://sunworld.vn/vi/sam-son', checkedAt: '2026-11-29' },
  sunWorldVungTau: { label: 'Sun World Vũng Tàu (trang chính thức)', url: 'https://sunworld.vn/vi/vung-tau', checkedAt: '2026-11-29' },
  vinWondersHome: { label: 'VinWonders (trang chủ chính thức)', url: 'https://vinwonders.com/vi/', checkedAt: '2026-11-29' },
  ttcWorld: { label: 'TTC World (trang chính thức của TTC Hospitality)', url: 'https://ttchospitality.vn/ttc-world', checkedAt: '2026-11-29' },
  ttcThungLungTinhYeu: { label: 'TTC World: Thung Lũng Tình Yêu', url: 'https://ttchospitality.vn/ttc-world/thung-lung-tinh-yeu', checkedAt: '2026-11-29' },
  ttcTaCu: { label: 'TTC World: Tà Cú', url: 'https://ttchospitality.vn/ttc-world/ttc-world-ta-cu', checkedAt: '2026-11-29' },
  ttcMekongAqua: { label: 'TTC World: TTC Mekong Aqua Park', url: 'https://ttchospitality.vn/ttc-world/ttc-mekong-aqua-park', checkedAt: '2026-11-29' },
  ttcVanPhongAqua: { label: 'TTC World: TTC Van Phong Aqua Park', url: 'https://ttchospitality.vn/ttc-world/ttc-van-phong-aqua-park', checkedAt: '2026-11-29' },
  ttcTrangBangAqua: { label: 'TTC World: TTC Trảng Bàng Aqua Park', url: 'https://ttchospitality.vn/ttc-world/ttc-trang-bang-aqua-park', checkedAt: '2026-11-29' },
  vneconomyCircusLand2022: {
    label: 'VnEconomy, 06/07/2022: Circus Land NovaWorld Phan Thiết mở cửa',
    url: 'https://vneconomy.vn/circus-land-novaworld-phan-thiet-hut-22-000-khach-tham-quan-sau-3-ngay-ra-mat.htm',
    checkedAt: '2026-11-29',
  },
  novaDreams: { label: 'NovaDreams (trang chính thức)', url: 'https://novadreams.com.vn/', checkedAt: '2026-11-29' },
  happyLandMocChau: { label: 'Mộc Châu Mộc: Happy Land Mộc Châu', url: 'https://mocchaumoc.com/happy-land-moc-chau/', checkedAt: '2026-11-29' },
} satisfies Record<string, ShowroomSource>
