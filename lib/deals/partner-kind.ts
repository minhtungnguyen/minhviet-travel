import type { DealLanding, DealPartner, PartnerKind } from '@/modules/content/schemas/deal.schema'
import { DEFAULT_DEAL_LANDING } from '@/lib/deals/deal-config'

/**
 * Words that mark a SUPPLIER whose service Minh Việt Travel sells
 * (hãng bay, khách sạn, khu vui chơi, bảo hiểm, du thuyền, nhà xe…).
 * Only used for offers saved before the "Loại" choice existed; once staff
 * pick a kind in Admin → Ưu đãi, that choice wins.
 */
const SUPPLIER_WORDS = [
  'airline', 'airways', 'hàng không', 'hãng bay', 'bamboo', 'vietjet', 'vietravel airlines',
  'hotel', 'khách sạn', 'resort', 'homestay', 'villa',
  'vinwonders', 'vinpearl', 'sun world', 'sunworld', 'novaworld', 'ttc world', 'happy land', 'công viên', 'khu vui chơi',
  'bảo hiểm', 'insurance', 'dbv', 'pvi', 'bảo việt',
  'du thuyền', 'cruise', 'nhà xe', 'limousine', 'tàu hỏa', 'đường sắt',
]

export function inferPartnerKind(name: string): PartnerKind {
  const n = ` ${name.toLowerCase()} `
  return SUPPLIER_WORDS.some((w) => n.includes(w)) ? 'nha-cung-cap' : 'doi-tac'
}

export function partnerKind(partner: Pick<DealPartner, 'kind' | 'name'>): PartnerKind {
  return partner.kind ?? inferPartnerKind(partner.name)
}

/** CMS texts of one block (Admin → Ưu đãi → Nội dung trang), defaults filled in. */
export function partnerKindTexts(landing: DealLanding, kind: PartnerKind) {
  const d = DEFAULT_DEAL_LANDING
  return kind === 'nha-cung-cap'
    ? {
        title: landing.supplierTitle || d.supplierTitle!,
        intro: landing.supplierIntro,
        note: landing.supplierNote,
        eyebrow: landing.supplierEyebrow || d.supplierEyebrow!,
        cardLabel: landing.supplierCardLabel || d.supplierCardLabel!,
      }
    : {
        title: landing.partnerTitle || d.partnerTitle!,
        intro: landing.partnerIntro,
        note: landing.partnerNote,
        eyebrow: landing.partnerEyebrow || d.partnerEyebrow!,
        cardLabel: landing.partnerCardLabel || d.partnerCardLabel!,
      }
}
