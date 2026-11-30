import type { ShowroomDestination, ShowroomImage, ShowroomProductInput, ShowroomTheme } from '@/lib/showroom/schema'
import { PARK_SOURCES as P } from '@/lib/showroom/sources'

/**
 * Park look for the Vé vui chơi showcase: colors, official photos and
 * logos. Photos and logos are the operators' own marketing material, used
 * with the owner's confirmation that Minh Việt distributes these tickets
 * (directly or through a tier-1 partner). They load from the operators'
 * CDNs; each photo has a local `fallbackSrc` so a moved file never leaves a
 * broken image.
 */

const SW = 'https://sun-ecommerce-cdn.azureedge.net/ecommerce/service-sites/asset'
const VW = 'https://static.vinwonders.com'

const logo = {
  sunWorld: { src: `${SW}/_default_upload_bucket/Logo_1742954093_1.png`, alt: 'Logo Sun World' },
  sunWorldHaLong: { src: `${SW}/SunWorldHaLong/_default_upload_bucket/LOGO%20HALONG%20RED_1753165397.png`, alt: 'Logo Sun World Hạ Long' },
  sunWorldFansipan: { src: `${SW}/SunWorldFansipan/_default_upload_bucket/LOGO%20PHANSIPAN%20RED_1753073885.png`, alt: 'Logo Sun World Fansipan Legend' },
  sunWorldBaDen: { src: `${SW}/SunWorldBaDen/_default_upload_bucket/LOGO%20BADEN%20RED_1752047754.png`, alt: 'Logo Sun World Bà Đen' },
  sunWorldSamSon: { src: `${SW}/SunWorldSamSon/_default_upload_bucket/LOGO%20SAMSON%20RED_1752047504.png`, alt: 'Logo Sun World Sầm Sơn' },
  sunWorldVungTau: { src: `${SW}/SunWorldVungTau/%E1%BA%A3nh/logo.png`, alt: 'Logo Sun World Vũng Tàu' },
  vinWonders: { src: `${VW}/production/logo-20.png`, alt: 'Logo VinWonders' },
} satisfies Record<string, ShowroomImage>

const img = (src: string, alt: string, fallbackSrc: string): ShowroomImage => ({ src, alt, fallbackSrc })

const theme = (from: string, to: string): ShowroomTheme => ({ from, to })

type Media = Pick<ShowroomProductInput, 'theme' | 'image' | 'logo' | 'gallery' | 'experiences'>

export const ticketMedia: Record<string, Media> = {
  'cap-treo-cat-hai-phu-long': {
    theme: theme('#0e88c9', '#21c7d9'),
    logo: logo.sunWorld,
    experiences: [
      { title: 'Ngắm vịnh từ trên cao', text: 'Cabin chạy cách mặt biển khoảng 100 đến 150 m, nhìn trọn cửa biển và đảo đá.' },
      { title: 'Trụ cáp 214,8 m', text: 'Trụ T3 được Guinness ghi nhận là trụ cáp treo cao nhất thế giới.' },
      { title: 'Hai nhà ga chủ đề', text: 'Ga Cát Hải như một xưởng đóng tàu, ga Phù Long mang chủ đề đại dương.' },
    ],
  },
  'show-ban-giao-huong-dao-xanh': {
    theme: theme('#6a3df0', '#ff3d8b'),
    logo: logo.sunWorld,
    experiences: [
      { title: 'Jetski và flyboard', text: 'Khoảng 40 vận động viên trình diễn trên mặt biển rộng hơn 50.000 m².' },
      { title: 'Pháo hoa trên biển', text: 'Show giữ hai kỷ lục Guinness về pháo hoa jetski và flyboard.' },
      { title: 'Đêm Cát Bà sôi động', text: 'Kết hợp chợ đêm Vui-Fest và các beach club ven biển trước hoặc sau show.' },
    ],
  },
  'vinwonders-vu-yen': {
    theme: theme('#ff3d8b', '#ff9f1c'),
    logo: logo.vinWonders,
    experiences: [
      { title: 'Khu trò chơi', text: 'Trò chơi cho cả trẻ nhỏ và người lớn ngay trong thành phố.' },
      { title: 'Vườn thú', text: 'Tổ hợp vui chơi kết hợp vườn thú trên đảo Vũ Yên.' },
      { title: 'Đi về trong ngày', text: 'Sát nội thành Hải Phòng, hợp cho cuối tuần của gia đình.' },
    ],
  },
  'sun-world-ha-long': {
    theme: theme('#f05a28', '#ffb648'),
    logo: logo.sunWorldHaLong,
    image: img(
      `${SW}/SunWorldHaLong/C%C3%A2u%20Chuy%E1%BB%87n%20SW/Ba%CC%89n%20sao%20cu%CC%89a%20Ca%CC%81p%20treo%20nu%CC%9B%CC%83%20Hoa%CC%80ng%20-%20Sun%20World%20Ha%CC%A3%20Long.jpg`,
      'Cáp treo Nữ Hoàng vượt vịnh Cửa Lục, Sun World Hạ Long',
      '/images/combo/ha-long-sunset.jpg',
    ),
    gallery: [
      img(`${SW}/SunWorldHaLong/C%C3%A2u%20Chuy%E1%BB%87n%20SW/shutterstock_1490942729_huge.jpg`, 'Toàn cảnh vịnh Hạ Long', '/images/hero/ha-long-bay.jpg'),
      img(`${SW}/SunWorldHaLong/C%C3%A2u%20Chuy%E1%BB%87n%20SW/DN_04021.jpg`, 'Khuôn viên Sun World Hạ Long', '/images/combo/ha-long-cruise.jpg'),
    ],
    experiences: [
      { title: 'Cáp treo Nữ Hoàng', text: 'Cabin 230 khách vượt vịnh Cửa Lục, từng giữ hai kỷ lục Guinness.' },
      { title: 'Vòng quay Mặt Trời', text: '64 cabin trên đồi Ba Đèo, mỗi vòng khoảng 20 phút ngắm toàn cảnh Hạ Long.' },
      { title: 'Công viên Rồng', text: 'Hơn 20 trò chơi cảm giác mạnh, tàu lượn, tháp rơi tự do.' },
      { title: 'Vườn Nhật, cầu cá Koi', text: 'Không gian văn hóa yên bình trên khu đồi Sun Hill.' },
    ],
  },
  'cong-vien-nuoc-typhoon-ha-long': {
    theme: theme('#0284c7', '#38bdf8'),
    logo: logo.sunWorldHaLong,
  },
  've-tham-quan-vinh-ha-long': {
    theme: theme('#0f766e', '#22c3a6'),
  },
  'cap-treo-fansipan': {
    theme: theme('#0f9d58', '#7ed957'),
    logo: logo.sunWorldFansipan,
    image: img(
      `${SW}/SunWorldFansipan/C%C3%A2u%20Chuy%E1%BB%87n%20SW/Thung%20lu%CC%83ng%20Mu%CC%9Bo%CC%9B%CC%80ng%20Hoa%20mu%CC%80a%20lu%CC%81a%20chi%CC%81n_Du%CC%9Bo%CC%9Bng%20Quo%CC%82%CC%81c%20Hie%CC%82%CC%81u.png`,
      'Thung lũng Mường Hoa mùa lúa chín, Sa Pa',
      '/images/hero/sapa-terraces.jpg',
    ),
    gallery: [
      img(
        `${SW}/SunWorldFansipan/C%C3%A2u%20Chuy%E1%BB%87n%20SW/%C4%90a%CC%A3i%20tu%CC%9Bo%CC%9B%CC%A3ng%20Pha%CC%A3%CC%82t%20ba%CC%86%CC%80ng%20%C4%91o%CC%82%CC%80ng%20o%CC%9B%CC%89%20%C4%91o%CC%A3%CC%82%20cao%20ho%CC%9Bn%203.000m%20ta%CC%A3i%20Sunworld%20Fansipan%20Legend.%20A%CC%89nh.%20To%CC%82%20Ba%CC%81%20Hie%CC%82%CC%81u.jpg`,
        'Đại tượng Phật bằng đồng ở độ cao hơn 3.000 m, Fansipan',
        '/images/combo/sapa-village.jpg',
      ),
      img(`${SW}/SunWorldFansipan/C%C3%A2u%20Chuy%E1%BB%87n%20SW/Ba%CC%89n%20sao%20cu%CC%89a%20cu%CC%9B%CC%81i%20ngu%CC%9B%CC%80i%20dao.jpg`, 'Lễ hội Sa Pa', '/images/combo/sapa-homestay.jpg'),
    ],
    experiences: [
      { title: 'Cáp treo 3 dây kỷ lục', text: 'Dài 6.292,5 m, chênh độ cao 1.368,93 m giữa hai ga.' },
      { title: 'Tàu hỏa Mường Hoa', text: 'Khoảng 6 phút từ thị xã Sa Pa ra ga cáp treo, ngắm thung lũng.' },
      { title: 'Quần thể tâm linh', text: '12 công trình từ độ cao 2.900 m, có Đại tượng Phật A Di Đà bằng đồng.' },
      { title: 'Thung lũng hoa hồng', text: 'Rộng 50.000 m² với hơn 300.000 gốc hồng.' },
    ],
  },
  'sun-world-ba-na-hills': {
    theme: theme('#d4a017', '#ff7a1a'),
    logo: logo.sunWorld,
    image: img(
      `${SW}/google-doc/post_id_17281/AD_4nXdXz9-DrwjZcPCj055keunnfKRqnFpI_MdNCU7Nb4ZF6ndNKBO0YAELOT0DbroWoK8FlY6K14k33EuDNyObghw4jGCYNejm030Z14vuRWjY1fEuYL_zxKPWVSnaho6OAHvc29PzRh9I8edpMejKs2lpYDjG4ClWuEOQ_hdvDTuujfUYcSk.webp`,
      'Cabin cáp treo Bà Nà giữa núi rừng',
      '/images/combo/da-nang.jpg',
    ),
    gallery: [
      img(
        `${SW}/google-doc/post_id_17281/AD_4nXfr7XfGxxswiawD_PN-FmBchecdfHE9d-wK4fKj679Wwi-NO2H7GlA1vTOq0tfr_lWFMAlazwlYvvlj_UaC9QBIM6VI3YYW5ZzL_hLRlmbgItKpsU_D6JCfr5J72MZd0XUL1AyZmX7iiq5hlyP04oQqaOSg2Az_zJ-jn81Nx0ZJvrdELTo.webp`,
        'Lễ hội ở làng Pháp, Bà Nà Hills',
        '/images/combo/da-nang-dragon-bridge.jpg',
      ),
    ],
    experiences: [
      { title: 'Cầu Vàng', text: 'Cây cầu nâng bởi đôi bàn tay khổng lồ giữa mây núi Bà Nà.' },
      { title: 'Làng Pháp', text: 'Phố đá, nhà thờ, lễ hội và Beer Plaza trên đỉnh núi.' },
      { title: 'Fantasy Park', text: 'Khu vui chơi trong nhà rộng tới 21.000 m² với hơn 100 trò chơi.' },
      { title: 'Cáp treo lên đỉnh', text: 'Khoảng 15 đến 20 phút lên độ cao khoảng 1.487 m.' },
    ],
  },
  'vinwonders-phu-quoc': {
    theme: theme('#7b2cbf', '#ff3d8b'),
    logo: logo.vinWonders,
    image: img(`${VW}/2022/04/vinwonders-phu-quoc-1_1636966257.jpeg`, 'VinWonders Phú Quốc nhìn từ trên cao', '/images/combo/phu-quoc.jpg'),
    gallery: [
      img(`${VW}/production/2025/04/VinWonders-Phu-Quoc-attractions.jpg`, 'Khu Đại lộ châu Âu, VinWonders Phú Quốc', '/images/combo/phu-quoc-sunset.jpg'),
      img(`${VW}/production/2025/04/Fantasy-World-in-VinWonders-Phu-Quoc.jpeg`, 'Khu Thế giới diệu kỳ, VinWonders Phú Quốc', '/images/combo/phu-quoc.jpg'),
      img(`${VW}/2022/05/VWPQ_Lifestyle_7.jpg`, 'Du khách vui chơi tại VinWonders Phú Quốc', '/images/combo/nghi-duong.jpg'),
    ],
    experiences: [
      { title: 'Cơn thịnh nộ của Zeus', text: 'Tàu lượn tốc độ cao, điểm nhấn của khu Thế giới phiêu lưu.' },
      { title: 'Cung điện Hải Vương', text: 'Thủy cung hình con rùa khổng lồ.' },
      { title: 'Show ONCE', text: 'Show diễn buổi tối trước khi rời công viên.' },
      { title: 'Sáu khu chủ đề', text: 'Từ Đại lộ châu Âu, Thế giới lốc xoáy đến Khu làng bí mật.' },
    ],
  },
  'vinpearl-safari-phu-quoc': {
    theme: theme('#2e7d32', '#f9a825'),
    logo: logo.vinWonders,
    image: img(`${VW}/production/Djp0SYge-vinpearl-safari-phu-quoc.jpg`, 'Động vật trong Vinpearl Safari Phú Quốc', '/images/combo/phu-quoc.jpg'),
    gallery: [img(`${VW}/2022/05/Vinpearl-Safari-PhuQuoc-20.jpg`, 'Khu thú thả tự nhiên, Vinpearl Safari', '/images/combo/phu-quoc-sunset.jpg')],
    experiences: [
      { title: 'Xe safari', text: 'Ngồi xe đi xuyên khu thú thả tự nhiên.' },
      { title: 'Vườn thú mở', text: 'Đi bộ ngắm thú trong không gian rộng khoảng 500 ha.' },
      { title: 'Show chim', text: 'Biểu diễn của các loài chim trong ngày.' },
    ],
  },
  'cap-treo-hon-thom': {
    theme: theme('#00a6c8', '#2fd3b5'),
    logo: logo.sunWorld,
    image: img(
      `${SW}/google-doc/post_id_17281/AD_4nXfp6kPNzQvHThGI92maWzqdr8Npb9MuH-0E-u7PcDN0rThqMb2z-V1_mMMgJt_CFJavNUAl7mKlBmB8Steg83fPH0m0hkcLplDIb-ArZ_K53bNTtc2IGYjBYCeB9VPaQx2vQBsd0ZvYUtY_3SBuHesKZWCTgdzQEukqa94Q-34GTg5Nowk.webp`,
      'Cáp treo Hòn Thơm vượt biển Phú Quốc',
      '/images/combo/phu-quoc-sunset.jpg',
    ),
    gallery: [
      img(
        `${SW}/google-doc/post_id_17281/AD_4nXeau8A_S-FNwRwDMEIEMYbEYiVVUapwgEqL11PKNfjA_aeGuugiG-NfT4cDpLzb9TfRvnzy_WRhgcAXbBunNYOPXnJ0abby_9fn9UWRvqbZsad8OGGS9Cq23fydup2aOVjl03fX9oLFYoRL958-YT7RmMJrxY7mN7SB10CxpF0m4YjYZX8.webp`,
        'Sun Paradise Land Phú Quốc',
        '/images/combo/phu-quoc.jpg',
      ),
    ],
    experiences: [
      { title: 'Cáp treo vượt biển', text: 'Tuyến cáp treo 3 dây giữ kỷ lục Guinness, ngắm quần đảo An Thới.' },
      { title: 'Cầu Hôn', text: 'Điểm hẹn hoàng hôn ở nam đảo Phú Quốc.' },
      { title: 'Pháo hoa mỗi tối', text: 'Hai show Kiss of the Sea và Symphony of the Sea.' },
    ],
  },
  'vinwonders-nha-trang': {
    theme: theme('#e0218a', '#7b2cbf'),
    logo: logo.vinWonders,
    image: img(`${VW}/2022/05/Hinh-anh-VinWonders-Nha-Trang-Fairy-land-Tata-show-3x2-so-8-1.jpg`, 'Khu Fairy Land và show Tata, VinWonders Nha Trang', '/images/combo/nha-trang.jpg'),
    experiences: [
      { title: 'Công viên nước trên biển', text: '39 máng trượt ở khu Tropical Paradise.' },
      { title: 'Zipline 880 m', text: 'Đường trượt dài với ba kỷ lục Việt Nam.' },
      { title: 'Show Tata', text: 'Show diễn buổi tối tại Fairy Land.' },
      { title: 'Sea World', text: 'Thủy cung với các loài sinh vật biển.' },
    ],
  },
  'vinwonders-wave-park-ha-noi': {
    theme: theme('#0077ff', '#00d4ff'),
    logo: logo.vinWonders,
    image: img(`${VW}/production/JdsWTzS2-vinwonders-ha-noi.jpg`, 'VinWonders Wave Park & Water Park Hà Nội', '/images/combo/nghi-duong.jpg'),
    experiences: [
      { title: 'Sáu bể tạo sóng', text: 'Trong đó có bể tạo sóng được giới thiệu là lớn nhất thế giới.' },
      { title: 'Hồ nước mặn Laguna', text: 'Chèo kayak giữa lòng Hà Nội.' },
      { title: 'Máng trượt và khu trẻ em', text: 'Cụm máng trượt cùng khu nước Aquarium cho bé.' },
    ],
  },
}

/* ------------------------------------------------------------------ */
/* Parks added for the wider showcase                                  */
/* ------------------------------------------------------------------ */

export const extraTicketDestinations: ShowroomDestination[] = [
  { slug: 'moc-chau', name: 'Mộc Châu', region: 'Sơn La', tagline: 'Cao nguyên hoa, nông trại và dù lượn.', order: 5 },
  { slug: 'sam-son', name: 'Sầm Sơn', region: 'Thanh Hóa', tagline: 'Biển và công viên nước cho mùa hè.', order: 6 },
  { slug: 'hoi-an', name: 'Hội An', region: 'Đà Nẵng', tagline: 'River Safari và đảo văn hóa dân gian.', order: 8 },
  { slug: 'tay-ninh', name: 'Tây Ninh', region: 'Tây Ninh', tagline: 'Núi Bà Đen, nóc nhà Nam Bộ.', order: 11 },
  { slug: 'da-lat', name: 'Đà Lạt', region: 'Lâm Đồng', tagline: 'Thung Lũng Tình Yêu, rừng thông và cầu kính.', order: 10 },
  { slug: 'phan-thiet', name: 'Phan Thiết', region: 'Lâm Đồng', tagline: 'Cáp treo Tà Cú và các công viên ven biển.', order: 11 },
  { slug: 'ben-tre', name: 'Bến Tre', region: 'Vĩnh Long', tagline: 'Công viên nước và vườn thú giữa miền Tây.', order: 12 },
  { slug: 'vung-tau', name: 'Vũng Tàu', region: 'TP. Hồ Chí Minh', tagline: 'Công viên nước và pháo hoa bên biển.', order: 12 },
]

export const extraTicketProducts: ShowroomProductInput[] = [
  {
    slug: 'grand-world-phu-quoc',
    title: 'Vé show Grand World Phú Quốc',
    destinationSlug: 'phu-quoc',
    provider: 'VinWonders',
    badge: 'Show & phố đêm',
    summary: 'Thành phố không ngủ ở bắc đảo: show Sắc màu Venice trên kênh và show thực cảnh Tinh Hoa Việt Nam.',
    theme: theme('#c2185b', '#ffb300'),
    logo: logo.vinWonders,
    image: img(`${VW}/2022/11/Optimized-4.jpg`, 'Grand World Phú Quốc về đêm', '/images/combo/phu-quoc-sunset.jpg'),
    highlights: ['Show Sắc màu Venice với thuyền gondola', 'Tinh Hoa Việt Nam: 4 chương, 12 tiết mục', 'Phố đi bộ và chợ đêm'],
    includes: ['Vé xem show theo hạng ghế', 'Có thể ghép vé VinWonders, Safari trong cùng chuyến'],
    description: ['Grand World nằm trong tổ hợp Phu Quoc United Center. Buổi tối, show Sắc màu Venice diễn trên mặt hồ với thuyền gondola, đèn LED và trình chiếu 3D; show Tinh Hoa Việt Nam có 4 chương, 12 tiết mục trên sân khấu hơn 11.200 m².'],
    experiences: [
      { title: 'Sắc màu Venice', text: 'Show trên mặt hồ với gondola, ánh sáng và trình chiếu 3D.' },
      { title: 'Tinh Hoa Việt Nam', text: 'Show thực cảnh 4 chương, 12 tiết mục, sân khấu hơn 11.200 m².' },
      { title: 'Phố đêm', text: 'Dạo phố, mua sắm và ăn uống sau khi xem show.' },
    ],
    goodFor: ['Gia đình', 'Cặp đôi', 'Nhóm bạn'],
    sources: [{ label: 'VinWonders (trang giới thiệu chính thức)', url: 'https://vinwonders.com/vi/about-us/', checkedAt: '2026-11-29' }, P.vinWondersHome],
    order: 14,
  },
  {
    slug: 'vinwonders-nam-hoi-an',
    title: 'Vé VinWonders Nam Hội An',
    destinationSlug: 'hoi-an',
    provider: 'VinWonders',
    badge: 'Công viên chủ đề',
    summary: 'Công viên văn hóa và River Safari, ngồi thuyền ngắm thú dọc sông, cách phố cổ Hội An không xa.',
    theme: theme('#ef6c00', '#e0218a'),
    logo: logo.vinWonders,
    image: img(`${VW}/production/2025/12/DJI_0355-rs-1.jpg`, 'VinWonders Nam Hội An nhìn từ trên cao', '/images/combo/da-nang.jpg'),
    highlights: ['River Safari đầu tiên ở Việt Nam', 'Đảo văn hóa dân gian', 'Công viên nước Water World'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Có thể ghép vé máy bay Hải Phòng – Đà Nẵng và khách sạn'],
    description: ['VinWonders Nam Hội An được xây trên vùng đất từng là thương cảng thế kỷ 16 đến 17. Công viên gồm Harbor Corner, đảo văn hóa dân gian, River Safari, Adventure Land và Water World.'],
    experiences: [
      { title: 'River Safari', text: 'Đi thuyền dọc sông ngắm thú, được giới thiệu là đầu tiên ở Việt Nam.' },
      { title: 'Đảo văn hóa dân gian', text: 'Không gian làng nghề, trò chơi và biểu diễn dân gian.' },
      { title: 'Water World', text: 'Công viên nước cho ngày nắng miền Trung.' },
    ],
    goodFor: ['Gia đình có trẻ nhỏ', 'Đoàn trường học'],
    sources: [{ label: 'VinWonders (trang giới thiệu chính thức)', url: 'https://vinwonders.com/vi/about-us/', checkedAt: '2026-11-29' }],
    order: 15,
  },
  {
    slug: 'sun-world-ba-den',
    title: 'Vé Sun World Bà Đen',
    destinationSlug: 'tay-ninh',
    provider: 'Sun World Bà Đen',
    badge: 'Cáp treo & tâm linh',
    summary: 'Cáp treo lên núi Bà Đen, chiêm bái tượng Phật Tây Bổ Đà Sơn giữa mây trời và xem show nước buổi tối.',
    theme: theme('#8a5cf6', '#f59e0b'),
    logo: logo.sunWorldBaDen,
    highlights: ['Tượng Phật Tây Bổ Đà Sơn trên đỉnh núi', 'Cáp treo lên núi Bà Đen', 'Show nhạc nước buổi tối'],
    includes: ['Vé cáp treo khứ hồi', 'Tùy chọn vé show buổi tối'],
    description: ['Sun World Bà Đen ở khu phố Ninh Phú, phường Bình Minh, Tây Ninh. Khách lên núi bằng cáp treo, chiêm bái tượng Phật Tây Bổ Đà Sơn, dạo các triển lãm, và vào dịp lễ hội có Chợ Lá trong Tuần văn hóa Việt.'],
    facts: [{ label: 'Giờ đóng cửa', value: '21:00 (theo Sun World, có thể thay đổi)' }],
    experiences: [
      { title: 'Tượng Phật Tây Bổ Đà Sơn', text: 'Công trình tâm linh trên đỉnh núi giữa mây trời.' },
      { title: 'Cáp treo', text: 'Đưa khách lên núi Bà Đen nhanh chóng.' },
      { title: 'Show nhạc nước', text: 'Trình diễn nước và âm nhạc vào buổi tối.' },
    ],
    goodFor: ['Gia đình', 'Người lớn tuổi', 'Đoàn hành hương'],
    sources: [P.sunWorldBaDen],
    order: 16,
  },
  {
    slug: 'sun-world-sam-son',
    title: 'Vé công viên nước Sun World Sầm Sơn',
    destinationSlug: 'sam-son',
    provider: 'Sun World Sầm Sơn',
    badge: 'Công viên nước',
    summary: 'Công viên nước hơn 33,5 ha ở Sầm Sơn với sông lười, bể tạo sóng và chuỗi máng trượt cảm giác mạnh.',
    theme: theme('#0ea5e9', '#22d3ee'),
    logo: logo.sunWorldSamSon,
    image: img(`${SW}/SunWorldSamSon/Banner/Thi%E1%BA%BFt%20k%E1%BA%BF%20ch%C6%B0a%20c%C3%B3%20t%C3%AAn%20(8).png`, 'Công viên nước Sun World Sầm Sơn', '/images/combo/nha-trang-boat.jpg'),
    highlights: ['Sông Đơ Huyền Thoại (sông lười)', 'Vịnh Sóng Thần bể tạo sóng', 'Máng trượt Hàm Cá Mập, Vực Lốc Xoáy'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Có thể ghép xe Hải Phòng – Sầm Sơn và khách sạn'],
    description: ['Sun World Sầm Sơn ở phường Sầm Sơn, Thanh Hóa, rộng hơn 33,5 ha. Các trò chơi gồm sông lười Sông Đơ Huyền Thoại, Cá Trê Vượt Thác, Vực Lốc Xoáy, Cá Đuối Vượt Sóng, Hàm Cá Mập và bể tạo sóng Vịnh Sóng Thần.'],
    experiences: [
      { title: 'Sông Đơ Huyền Thoại', text: 'Thả phao dọc sông lười, hợp cả nhà.' },
      { title: 'Vịnh Sóng Thần', text: 'Bể tạo sóng cho những đợt sóng lớn giữa công viên.' },
      { title: 'Máng trượt cảm giác mạnh', text: 'Hàm Cá Mập, Vực Lốc Xoáy, Cá Đuối Vượt Sóng.' },
    ],
    goodFor: ['Gia đình', 'Nhóm bạn', 'Công đoàn'],
    notes: ['Công viên nước mở theo mùa hè. Giờ mở cửa đang được Sun World cập nhật.'],
    sources: [P.sunWorldSamSon],
    order: 17,
  },
  {
    slug: 'sun-world-vung-tau',
    title: 'Vé công viên nước Sun World Vũng Tàu',
    destinationSlug: 'vung-tau',
    provider: 'Sun World Vũng Tàu',
    badge: 'Công viên nước',
    summary: 'Công viên nước 15 ha ở Blanca City với 20 trò chơi, đại thủy chiến thuyền thúng và pháo hoa tối thứ Bảy.',
    theme: theme('#2563eb', '#06b6d4'),
    logo: logo.sunWorldVungTau,
    highlights: ['15 ha, 20 trò chơi nước', 'Đại thủy chiến thuyền thúng', 'Pháo hoa tối thứ Bảy'],
    includes: ['Vé vào cổng người lớn, trẻ em'],
    description: ['Sun World Vũng Tàu nằm trong khu Blanca City, rộng 15 ha với 20 trò chơi nước. Điểm vui riêng là trận thủy chiến bằng thuyền thúng, pool party và pháo hoa tối thứ Bảy.'],
    facts: [{ label: 'Lịch mở cửa', value: 'Từ 19/10/2026 mở thứ Sáu đến Chủ nhật, thứ Bảy đến 21:00 (theo Sun World)' }],
    experiences: [
      { title: 'Thủy chiến thuyền thúng', text: 'Trận chiến nước vui nhộn cho nhóm bạn và gia đình.' },
      { title: 'Pool party', text: 'Âm nhạc sôi động bên hồ bơi.' },
      { title: 'Pháo hoa thứ Bảy', text: 'Kết thúc ngày chơi bằng pháo hoa bên biển.' },
    ],
    goodFor: ['Nhóm bạn', 'Gia đình'],
    sources: [P.sunWorldVungTau],
    order: 18,
  },
  {
    slug: 'happy-land-moc-chau',
    title: 'Vé Happy Land Mộc Châu',
    destinationSlug: 'moc-chau',
    badge: 'Nông trại & phiêu lưu',
    summary: 'Nông trại cừu, dê, cưỡi ngựa, dù lượn đôi và đua xe địa hình giữa cao nguyên Mộc Châu.',
    theme: theme('#16a34a', '#f472b6'),
    highlights: ['Dù lượn đôi cùng phi công, khoảng 8 phút', 'Nông trại cừu, dê, cưỡi ngựa', 'Bắn cung, câu cá, BBQ buổi tối'],
    includes: ['Vé vào cổng hoặc vé từng trải nghiệm', 'Có thể ghép xe Hải Phòng – Mộc Châu và homestay'],
    description: ['Happy Land Mộc Châu là khu trải nghiệm ở cao nguyên Mộc Châu, Sơn La. Khách có thể bay dù lượn đôi cùng phi công, đua xe địa hình, vào nông trại cừu và dê, cưỡi ngựa, dạo chợ phiên vùng cao và ăn BBQ buổi tối.'],
    experiences: [
      { title: 'Dù lượn đôi', text: 'Bay cùng phi công khoảng 8 phút trên cao nguyên.' },
      { title: 'Nông trại vui vẻ', text: 'Cừu, dê, cưỡi ngựa và vườn hoa.' },
      { title: 'Happy Safari', text: 'Bắn cung, câu cá và BBQ buổi tối.' },
    ],
    goodFor: ['Gia đình có trẻ nhỏ', 'Nhóm bạn'],
    notes: ['Thông tin tham khảo từ đơn vị lữ hành địa phương; Minh Việt xác nhận lại các hoạt động khi đặt.'],
    sources: [P.happyLandMocChau],
    order: 19,
  },
  /* ------------------------------ TTC World ------------------------------ */
  {
    slug: 'ttc-thung-lung-tinh-yeu',
    title: 'Vé Thung Lũng Tình Yêu Đà Lạt',
    destinationSlug: 'da-lat',
    provider: 'TTC World',
    badge: 'Khu du lịch sinh thái',
    summary: 'Khu du lịch 137,5 ha giữa rừng thông Đà Lạt, có cầu kính Ngàn Thông, mê cung cây xanh và cụm trò chơi trên cao.',
    theme: theme('#db2777', '#a3e635'),
    image: img(`https://ttchospitality.vn/files/images/Thung-lung-tinh-yeu/Cau%20kinh%202.JPG`, 'Cầu kính Ngàn Thông ở Thung Lũng Tình Yêu, Đà Lạt', '/images/combo/nghi-duong.jpg'),
    gallery: [
      img(`https://ttchospitality.vn/files/images/Thung-lung-tinh-yeu/me-cung-tinh-yeu.jpg`, 'Mê cung cây xanh Thung Lũng Tình Yêu', '/images/combo/cap-doi.jpg'),
      img(`https://ttchospitality.vn/files/images/Thung-lung-tinh-yeu/Cong%20chieng.JPG`, 'Biểu diễn cồng chiêng ở Thung Lũng Tình Yêu', '/images/ho-so-nang-luc/dv-vui-choi.webp'),
      img(`https://ttchospitality.vn/files/images/Thung-lung-tinh-yeu/360tlty.jpg`, 'Toàn cảnh Thung Lũng Tình Yêu', '/images/combo/nghi-duong.jpg'),
    ],
    highlights: ['Cầu kính Ngàn Thông nối Đồi Mộng Mơ', 'Mê cung dài 1.500 m từ 24.000 cây xanh', 'Highwire, zipline và đường đi trên cao'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Có thể ghép khách sạn Đà Lạt'],
    description: ['Thung Lũng Tình Yêu thuộc TTC World, nằm trên đường Mai Anh Đào, phường Lâm Viên, Đà Lạt. Khu rộng 137,5 ha với cầu kính Ngàn Thông nối sang Đồi Mộng Mơ, mê cung dài 1.500 m tường cao 2 m làm từ 24.000 cây xanh, cùng cụm highwire và zipline ở độ cao 9 m.'],
    facts: [
      { label: 'Địa chỉ', value: '03 - 05 - 07 Mai Anh Đào, phường Lâm Viên, Đà Lạt' },
      { label: 'Diện tích', value: '137,5 ha' },
      { label: 'Show cồng chiêng', value: 'Sáng 9h đến 11h, chiều 14h đến 16h' },
    ],
    experiences: [
      { title: 'Cầu kính Ngàn Thông', text: 'Đi bộ trên kính giữa rừng thông, nối sang Đồi Mộng Mơ.' },
      { title: 'Mê cung tình yêu', text: 'Dài 1.500 m, tường cây cao 2 m, hợp chơi theo nhóm.' },
      { title: 'Phiêu lưu trên cao', text: 'Highwire, zipline ở 9 m và đường đi trên cao dài 2 km.' },
    ],
    goodFor: ['Cặp đôi', 'Gia đình', 'Nhóm bạn'],
    sources: [P.ttcThungLungTinhYeu, P.ttcWorld],
    order: 20,
  },
  {
    slug: 'ttc-world-ta-cu',
    title: 'Vé cáp treo TTC World Tà Cú',
    destinationSlug: 'phan-thiet',
    provider: 'TTC World',
    badge: 'Cáp treo lên núi',
    summary: 'Cáp treo dài 1.600 m lên núi Tà Cú, chiêm bái tượng Phật nằm 49 m ở độ cao 649 m.',
    theme: theme('#0f766e', '#facc15'),
    image: img(`https://ttchospitality.vn/files/images/Ta-cu/MG_2360.jpg`, 'Núi Tà Cú nhìn từ trên cao', '/images/combo/nghi-duong.jpg'),
    gallery: [
      img(`https://ttchospitality.vn/files/images/Ta-cu/1V8A5532.png`, 'Cabin cáp treo Tà Cú', '/images/combo/gia-dinh.jpg'),
      img(`https://ttchospitality.vn/files/images/Ta-cu/cover%20Ta%20Cu.png`, 'Khu du lịch Tà Cú', '/images/combo/nghi-duong.jpg'),
    ],
    highlights: ['Cáp treo 1.600 m, 25 cabin', 'Tượng Phật nằm dài 49 m trên núi', 'Tháp chuông gió lớn nhất Việt Nam năm 2024'],
    includes: ['Vé cáp treo khứ hồi', 'Có thể ghép xe và khách sạn Phan Thiết'],
    description: ['TTC World Tà Cú ở xã Hàm Thuận Nam (trước thuộc Bình Thuận, nay thuộc Lâm Đồng). Tuyến cáp dài 1.600 m, cao 505 m với 25 cabin đưa khách lên tượng Phật nằm dài 49 m, cao 7 m ở độ cao 649 m. Trên núi còn có tháp chuông gió cao 10,05 m, cầu thang vô cực bảy sắc và thác nước Tà Cú.'],
    facts: [
      { label: 'Cáp treo', value: '1.600 m, cao 505 m, 25 cabin' },
      { label: 'Tượng Phật nằm', value: 'Dài 49 m, ở độ cao 649 m' },
    ],
    experiences: [
      { title: 'Cáp treo xuyên rừng', text: 'Tuyến cáp 1.600 m vượt sườn núi Tà Cú.' },
      { title: 'Tượng Phật nằm', text: 'Dài 49 m, cao 7 m, giữa rừng núi linh thiêng.' },
      { title: 'Tháp chuông gió', text: 'Cao 10,05 m, lớn nhất Việt Nam năm 2024.' },
    ],
    goodFor: ['Gia đình', 'Người lớn tuổi', 'Đoàn hành hương'],
    sources: [P.ttcTaCu, P.ttcWorld],
    order: 21,
  },
  {
    slug: 'ttc-mekong-aqua-park',
    title: 'Vé TTC Mekong Aqua Park Bến Tre',
    destinationSlug: 'ben-tre',
    provider: 'TTC World',
    badge: 'Công viên nước & vườn thú',
    summary: 'Công viên nước đầu tiên ở Bến Tre, có bể tạo sóng 750 m², máng trượt cầu vồng và vườn thú Tiny Zoo.',
    theme: theme('#0284c7', '#22c55e'),
    image: img(`https://ttchospitality.vn/files/images/TTC%20MEKONG%20AQUA%20PARK/WBe-tao-song.png`, 'Bể tạo sóng TTC Mekong Aqua Park', '/images/combo/gia-dinh.jpg'),
    gallery: [
      img(`https://ttchospitality.vn/files/images/TTC%20MEKONG%20AQUA%20PARK/wDuong-truot-cau-vong.png`, 'Máng trượt cầu vồng TTC Mekong Aqua Park', '/images/ho-so-nang-luc/dv-vui-choi.webp'),
      img(`https://ttchospitality.vn/files/images/TTC%20MEKONG%20AQUA%20PARK/HINH%20-%20CHECKIN%20VUON%20THU%202.JPG`, 'Vườn thú Tiny Zoo', '/images/combo/gia-dinh.jpg'),
    ],
    highlights: ['Bể tạo sóng 750 m², sóng cao 1,2 m', 'Máng trượt cầu vồng 45 m, ống xoắn gần 80 m', 'Tiny Zoo: alpaca, thiên nga, dê lùn, hươu sao'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Báo giá vé đoàn trường học'],
    description: ['TTC Mekong Aqua Park là công viên nước đầu tiên ở Bến Tre cũ (nay thuộc Vĩnh Long). Bể tạo sóng rộng khoảng 750 m², sâu 0 đến 1,8 m, sóng cao tới 1,2 m; máng trượt cầu vồng dài 45 m mỗi làn và ống trượt xoắn gần 80 m. Vườn thú Tiny Zoo có alpaca, thiên nga, dê lùn, hươu sao, nai và thỏ.'],
    experiences: [
      { title: 'Bể tạo sóng', text: 'Khoảng 750 m², sóng cao tới 1,2 m.' },
      { title: 'Máng trượt cầu vồng', text: 'Mỗi làn dài 45 m, đua cùng bạn bè.' },
      { title: 'Tiny Zoo', text: 'Cho alpaca, dê lùn, hươu sao ăn tận tay.' },
    ],
    goodFor: ['Gia đình có trẻ nhỏ', 'Đoàn học sinh'],
    sources: [P.ttcMekongAqua, P.ttcWorld],
    order: 22,
  },
  {
    slug: 'ttc-van-phong-aqua-park',
    title: 'Vé TTC Van Phong Aqua Park Dốc Lết',
    destinationSlug: 'nha-trang',
    provider: 'TTC World',
    badge: 'Công viên nước',
    summary: 'Công viên nước ở Dốc Lết, Ninh Hòa, có máng trượt King Cobra, Abyss và rừng phi lao cắm trại 3,5 ha.',
    theme: theme('#7c3aed', '#06b6d4'),
    image: img(`https://ttchospitality.vn/files/images/TTC%20VAN%20PHONG%20AQUA%20PARK/Congviennuoc2.jpg`, 'TTC Van Phong Aqua Park ở Dốc Lết', '/images/combo/nha-trang.jpg'),
    gallery: [
      img(`https://ttchospitality.vn/files/images/TTC%20VAN%20PHONG%20AQUA%20PARK/775926194_1581229936746895_2693937564328838961_n.jpg`, 'Máng trượt TTC Van Phong Aqua Park', '/images/ho-so-nang-luc/dv-vui-choi.webp'),
      img(`https://ttchospitality.vn/files/images/TTC-RESORT-DOC-LET/3-770x400.png`, 'Rừng cắm trại ở Dốc Lết', '/images/combo/nghi-duong.jpg'),
    ],
    highlights: ['3 làn trượt cầu vồng', 'Máng loa Abyss, ống xoắn King Cobra', 'Rừng cắm trại 3,5 ha và Tiny Zoo'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Có thể ghép xe từ Nha Trang'],
    description: ['TTC Van Phong Aqua Park nằm ở Dốc Lết, phường Đông Ninh Hòa, Khánh Hòa. Công viên có ba làn trượt cầu vồng, máng loa Abyss, ống trượt xoắn King Cobra, vườn thú tương tác Tiny Zoo và khu rừng cắm trại rộng 3,5 ha.'],
    facts: [{ label: 'Địa chỉ', value: 'Dốc Lết, phường Đông Ninh Hòa, Khánh Hòa' }],
    experiences: [
      { title: 'King Cobra', text: 'Ống trượt xoắn ốc cảm giác mạnh.' },
      { title: 'Abyss', text: 'Máng trượt hình loa khổng lồ.' },
      { title: 'Cắm trại bên biển', text: 'Khu rừng 3,5 ha ngay cạnh biển Dốc Lết.' },
    ],
    goodFor: ['Nhóm bạn', 'Gia đình'],
    sources: [P.ttcVanPhongAqua, P.ttcWorld],
    order: 23,
  },
  {
    slug: 'ttc-trang-bang-aqua-park',
    title: 'Vé TTC Trảng Bàng Aqua Park',
    destinationSlug: 'tay-ninh',
    provider: 'TTC World',
    badge: 'Công viên nước',
    summary: 'Bãi biển thu nhỏ giữa Tây Ninh: khu tạo sóng, đường trượt cảm giác mạnh và sân chơi nước cho bé.',
    theme: theme('#ea580c', '#0ea5e9'),
    image: img(`https://ttchospitality.vn/files/files/TTC%20TRANG%20BANG%20AQUA%20PARK/TTC%20Trang%20Bang%20Aqua%20Park%20tao%20song%20%C4%91a%20nen%20dung%20luong.png`, 'Khu tạo sóng TTC Trảng Bàng Aqua Park', '/images/combo/gia-dinh.jpg'),
    gallery: [
      img(`https://ttchospitality.vn/files/files/TTC%20TRANG%20BANG%20AQUA%20PARK/Trang%20Bang%203.jpg`, 'Đường trượt TTC Trảng Bàng Aqua Park', '/images/ho-so-nang-luc/dv-vui-choi.webp'),
    ],
    highlights: ['Khu tạo sóng như bãi biển', 'Đường trượt cảm giác mạnh', 'Kid Spray và sân chơi nước cho bé'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Hợp đi về trong ngày từ TP.HCM'],
    description: ['TTC Trảng Bàng Aqua Park ở khu vực Trảng Bàng, Tây Ninh, được giới thiệu là bãi biển thu nhỏ giữa lòng Tây Ninh. Công viên có khu tạo sóng, sân chơi nước, thủy trại, đường trượt cảm giác mạnh, Kid Spray và khu ẩm thực.'],
    experiences: [
      { title: 'Khu tạo sóng', text: 'Tắm sóng như ở biển, ngay gần TP.HCM.' },
      { title: 'Đường trượt mạnh', text: 'Cho người thích cảm giác tốc độ.' },
      { title: 'Kid Spray', text: 'Sân phun nước an toàn cho bé.' },
    ],
    goodFor: ['Gia đình có trẻ nhỏ', 'Nhóm bạn'],
    sources: [P.ttcTrangBangAqua, P.ttcWorld],
    order: 24,
  },
  /* ------------------------------ NovaDreams ----------------------------- */
  {
    slug: 'circus-land-novaworld-phan-thiet',
    title: 'Vé Circus Land NovaWorld Phan Thiết',
    destinationSlug: 'phan-thiet',
    provider: 'NovaDreams',
    badge: 'Công viên giải trí',
    summary: 'Công viên trò chơi phong cách Mỹ, chủ đề rạp xiếc, ngay cạnh bãi biển Miami Bikini Beach ở NovaWorld Phan Thiết.',
    theme: theme('#e11d48', '#f59e0b'),
    highlights: ['7 loại trò chơi cảm giác mạnh', 'Happy Wheel, Kraken, Space Train, UFO Flenzy', 'Show hoạt náo không khí lễ hội xiếc'],
    includes: ['Vé vào cổng người lớn, trẻ em', 'Có thể ghép khách sạn và xe đi Phan Thiết'],
    description: ['Circus Land rộng 1,5 ha, do NovaDreams vận hành, nằm cạnh bãi biển Miami Bikini Beach trong NovaWorld Phan Thiết (đường Lạc Long Quân, Tiến Thành). Công viên mở cửa tháng 7/2022 với 7 loại trò chơi như Happy Wheel, Power Swincer, Dream Carousel, Let\'s Fly!, UFO Flenzy, Kraken, Space Train và các show hoạt náo theo chủ đề xiếc.'],
    facts: [
      { label: 'Địa chỉ', value: 'Miami Bikini Beach, NovaWorld, Lạc Long Quân, Tiến Thành, Phan Thiết' },
      { label: 'Diện tích', value: '1,5 ha' },
    ],
    experiences: [
      { title: 'Kraken', text: 'Trò chơi cảm giác mạnh mang hình quái vật biển.' },
      { title: 'Happy Wheel', text: 'Vòng quay ngắm biển Phan Thiết.' },
      { title: 'Lễ hội xiếc', text: 'Show hoạt náo và không khí rạp xiếc cho cả nhà.' },
    ],
    goodFor: ['Gia đình có trẻ nhỏ', 'Nhóm bạn'],
    notes: ['Thông tin theo báo chí khi khai trương (2022); Minh Việt xác nhận lịch mở cửa và trò chơi hiện tại khi đặt.'],
    sources: [P.vneconomyCircusLand2022, P.novaDreams],
    order: 25,
  },
]
