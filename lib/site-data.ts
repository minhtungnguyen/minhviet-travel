/**
 * The ready-made tours on /tours and /tour/[slug].
 *
 * Brief item 03: the old demo dates (07–08/2026, now past), "Còn N chỗ",
 * star ratings, "Bán chạy" badges, departure cities and prices had no
 * source and were removed. Add `price`, `departure` or `date` back only
 * with a confirmed departure; an empty field is simply not shown and the
 * price reads "Liên hệ báo giá".
 */
export type Tour = {
  id: string
  title: string
  country: string
  category: 'Châu Á' | 'Châu Âu' | 'Nội địa'
  duration: string
  /** Confirmed public price, e.g. "27.900.000₫". Empty = "Liên hệ báo giá". */
  price?: string
  /** Confirmed departure city. Empty = hidden. */
  departure?: string
  /** Next confirmed departure date. Empty = hidden. */
  date?: string
  image: string
}

export const TOUR_PRICE_FALLBACK = 'Liên hệ báo giá'

export const tours: Tour[] = [
  {
    id: 'tokyo',
    title: 'Tokyo — Núi Phú Sĩ — Hakone',
    country: 'Nhật Bản',
    category: 'Châu Á',
    duration: '5N4Đ',
    image: '/tour-tokyo.webp',
  },
  {
    id: 'korea',
    title: 'Seoul — Nami — Everland mùa thu',
    country: 'Hàn Quốc',
    category: 'Châu Á',
    duration: '5N4Đ',
    image: '/tour-korea.webp',
  },
  {
    id: 'europe',
    title: 'Thụy Sĩ — Pháp — Ý cao cấp',
    country: 'Châu Âu',
    category: 'Châu Âu',
    duration: '9N8Đ',
    image: '/tour-europe.webp',
  },
  {
    id: 'bali',
    title: 'Bali — Thiên đường nghỉ dưỡng',
    country: 'Indonesia',
    category: 'Châu Á',
    duration: '4N3Đ',
    image: '/tour-bali.webp',
  },
  {
    id: 'phuquoc',
    title: 'Phú Quốc — Nam Đảo — Hòn Thơm',
    country: 'Việt Nam',
    category: 'Nội địa',
    duration: '3N2Đ',
    image: '/dest-vietnam.webp',
  },
  {
    id: 'singapore',
    title: 'Singapore — Sentosa — Gardens by the Bay',
    country: 'Singapore',
    category: 'Châu Á',
    duration: '4N3Đ',
    image: '/dest-singapore.webp',
  },
]

export const tourFilters = ['Tất cả', 'Châu Á', 'Châu Âu', 'Nội địa'] as const
