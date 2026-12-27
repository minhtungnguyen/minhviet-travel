/**
 * Mã nước trong mã tour MV_<NCC>_<NƯỚC>_<SỐ>. Client-safe, no I/O.
 *
 * Rules:
 * - A code never changes and is never reused: saved tours carry it for good.
 * - A country with its own row uses that code; every other country falls in the
 *   region row of its continent (`region: true`), so no tour is ever stuck
 *   without a code (owner 27/12/2026: the Sri Lanka tour had none).
 * - To add a country later: add a row here. 2–3 letters A–Z (also checked by
 *   the database), and never "MV", which is the prefix of every code.
 */
export type CountryCode = {
  code: string
  label: string
  group: string
  /** Other names seen in tours, matched without accents. */
  aliases?: string[]
  /** Covers several countries. */
  region?: true
}

const ASIA_EAST = 'Đông Á'
const ASIA_SOUTHEAST = 'Đông Nam Á'
const ASIA_OTHER = 'Nam Á, Trung Á, Trung Đông'
const EUROPE = 'Châu Âu'
const REST = 'Châu Mỹ, Châu Úc, Châu Phi'

export const COUNTRY_CODES: CountryCode[] = [
  { code: 'VN', label: 'Việt Nam (tour trong nước)', group: 'Trong nước', aliases: ['Việt Nam', 'Vietnam'] },

  { code: 'TQ', label: 'Trung Quốc', group: ASIA_EAST, aliases: ['China'] },
  { code: 'HK', label: 'Hồng Kông', group: ASIA_EAST, aliases: ['Hong Kong', 'Hongkong'] },
  { code: 'MC', label: 'Ma Cao', group: ASIA_EAST, aliases: ['Macao', 'Macau'] },
  { code: 'DL', label: 'Đài Loan', group: ASIA_EAST, aliases: ['Taiwan'] },
  { code: 'HQ', label: 'Hàn Quốc', group: ASIA_EAST, aliases: ['Korea', 'South Korea'] },
  { code: 'NB', label: 'Nhật Bản', group: ASIA_EAST, aliases: ['Nhật', 'Japan'] },
  { code: 'MO', label: 'Mông Cổ', group: ASIA_EAST, aliases: ['Mongolia'] },
  { code: 'TT', label: 'Triều Tiên', group: ASIA_EAST, aliases: ['Bắc Triều Tiên', 'North Korea'] },

  { code: 'TL', label: 'Thái Lan', group: ASIA_SOUTHEAST, aliases: ['Thailand'] },
  { code: 'SG', label: 'Singapore', group: ASIA_SOUTHEAST },
  { code: 'ML', label: 'Malaysia', group: ASIA_SOUTHEAST },
  { code: 'ID', label: 'Indonesia (Bali)', group: ASIA_SOUTHEAST, aliases: ['Indonesia', 'Bali'] },
  { code: 'LA', label: 'Lào', group: ASIA_SOUTHEAST, aliases: ['Laos'] },
  { code: 'CP', label: 'Campuchia', group: ASIA_SOUTHEAST, aliases: ['Cambodia', 'Cam-pu-chia'] },
  { code: 'PL', label: 'Philippines', group: ASIA_SOUTHEAST, aliases: ['Philippin'] },
  { code: 'MM', label: 'Myanmar', group: ASIA_SOUTHEAST, aliases: ['Miến Điện'] },
  { code: 'BN', label: 'Brunei', group: ASIA_SOUTHEAST },
  { code: 'DT', label: 'Đông Timor', group: ASIA_SOUTHEAST, aliases: ['Timor-Leste'] },

  { code: 'AD', label: 'Ấn Độ', group: ASIA_OTHER, aliases: ['India'] },
  { code: 'SRL', label: 'Sri Lanka', group: ASIA_OTHER, aliases: ['Srilanka', 'Tích Lan'] },
  { code: 'MD', label: 'Maldives', group: ASIA_OTHER },
  { code: 'NP', label: 'Nepal', group: ASIA_OTHER },
  { code: 'BT', label: 'Bhutan', group: ASIA_OTHER },
  { code: 'TNK', label: 'Thổ Nhĩ Kỳ', group: ASIA_OTHER, aliases: ['Turkey', 'Türkiye'] },
  {
    code: 'DB',
    label: 'Dubai, Trung Đông',
    group: ASIA_OTHER,
    region: true,
    aliases: [
      'Dubai', 'Abu Dhabi', 'UAE', 'Các Tiểu vương quốc Ả Rập Thống nhất', 'Các Tiểu vương quốc Ả Rập Thống nhất (UAE)', 'Trung Đông',
      'Qatar', 'Oman', 'Bahrain', 'Kuwait', 'Ả Rập Xê Út', 'Ả Rập Saudi', 'Saudi Arabia', 'Jordan', 'Israel', 'Li Băng', 'Lebanon', 'Iran', 'Iraq',
    ],
  },
  {
    code: 'TA',
    label: 'Trung Á, Kavkaz (Kazakhstan, Uzbekistan, Georgia...)',
    group: ASIA_OTHER,
    region: true,
    aliases: ['Trung Á', 'Kazakhstan', 'Uzbekistan', 'Kyrgyzstan', 'Tajikistan', 'Turkmenistan', 'Georgia', 'Gruzia', 'Armenia', 'Azerbaijan'],
  },
  {
    code: 'NA',
    label: 'Nam Á khác (Bangladesh, Pakistan...)',
    group: ASIA_OTHER,
    region: true,
    aliases: ['Nam Á', 'Bangladesh', 'Pakistan', 'Afghanistan'],
  },

  {
    code: 'CA',
    label: 'Châu Âu',
    group: EUROPE,
    region: true,
    aliases: [
      'Pháp', 'Đức', 'Ý', 'Italia', 'Italy', 'Thụy Sĩ', 'Thụy Sỹ', 'Anh', 'Vương quốc Anh', 'Scotland', 'Ireland', 'Hà Lan', 'Bỉ', 'Luxembourg',
      'Tây Ban Nha', 'Bồ Đào Nha', 'Áo', 'Séc', 'Cộng hòa Séc', 'Hungary', 'Ba Lan', 'Slovakia', 'Slovenia', 'Croatia', 'Hy Lạp', 'Na Uy',
      'Thụy Điển', 'Đan Mạch', 'Phần Lan', 'Iceland', 'Monaco', 'Vatican', 'Bulgaria', 'Romania', 'Serbia', 'Montenegro', 'Albania', 'Estonia',
      'Latvia', 'Litva', 'Ukraina', 'Ukraine', 'Belarus', 'Malta', 'Síp',
    ],
  },
  { code: 'NG', label: 'Nga', group: EUROPE, aliases: ['Liên bang Nga', 'Russia'] },

  { code: 'MY', label: 'Mỹ, Canada', group: REST, region: true, aliases: ['Mỹ', 'Hoa Kỳ', 'USA', 'Canada'] },
  {
    code: 'NM',
    label: 'Nam Mỹ, Trung Mỹ, Caribe',
    group: REST,
    region: true,
    aliases: ['Nam Mỹ', 'Mexico', 'Cuba', 'Brazil', 'Argentina', 'Chile', 'Peru', 'Colombia', 'Bolivia', 'Ecuador', 'Panama', 'Costa Rica'],
  },
  { code: 'UC', label: 'Úc, New Zealand', group: REST, region: true, aliases: ['Úc', 'Australia', 'New Zealand'] },
  { code: 'TBD', label: 'Đảo Thái Bình Dương (Fiji, Palau...)', group: REST, region: true, aliases: ['Fiji', 'Palau', 'Samoa', 'Tonga', 'Papua New Guinea'] },
  { code: 'AC', label: 'Ai Cập', group: REST, aliases: ['Egypt'] },
  {
    code: 'CF',
    label: 'Châu Phi (Nam Phi, Kenya, Maroc...)',
    group: REST,
    region: true,
    aliases: ['Châu Phi', 'Nam Phi', 'Kenya', 'Tanzania', 'Maroc', 'Morocco', 'Tunisia', 'Mauritius', 'Seychelles', 'Madagascar', 'Ethiopia', 'Zimbabwe', 'Zambia', 'Namibia', 'Botswana', 'Uganda', 'Rwanda'],
  },
]

/** Groups in display order, for <optgroup>. */
export const COUNTRY_CODE_GROUPS = [...new Set(COUNTRY_CODES.map((c) => c.group))].map((group) => ({
  group,
  items: COUNTRY_CODES.filter((c) => c.group === group),
}))

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const BY_NAME = new Map(COUNTRY_CODES.flatMap((c) => [c.label, ...(c.aliases ?? [])].map((name) => [norm(name), c.code] as const)))

/**
 * Suggested code from the tour's own "Quốc gia / tỉnh" list: the first name we
 * know wins (tour nhiều nước: nước đầu là nước chính). Việt Nam counts only when
 * no other country is named, as cross-border tours list it too. '' = staff pick.
 */
export function suggestCountryCode(countries: string[], domestic: boolean): string {
  if (domestic) return 'VN'
  const codes = countries.map((name) => BY_NAME.get(norm(name))).filter((code): code is string => Boolean(code))
  return codes.find((code) => code !== 'VN') ?? codes[0] ?? ''
}
