import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

/** Every tour code starts with this; staff cannot change it (owner 23/12/2026). */
export const INTERNAL_CODE_PREFIX = 'MV_'

/** Codes issued before migration 0061. */
const UNPREFIXED_CODE_PATTERN = /^[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$/

/** "THS_TQ_001" → "MV_THS_TQ_001"; a code that has the prefix is returned as is (a supplier may itself be called MV). */
export function withInternalCodePrefix(code: string): string {
  return UNPREFIXED_CODE_PATTERN.test(code) ? `${INTERNAL_CODE_PREFIX}${code}` : code
}

/**
 * "MV_THS_TQ_001", the one code customers and staff both see (owner
 * 27/12/2026). Undefined until the tour has a supplier and a code.
 */
export function mvTourCode(tour: Pick<GroupTour, 'internalCode'>): string | undefined {
  return tour.internalCode && withInternalCodePrefix(tour.internalCode)
}

/** For the PDF and Admin lists: the MV_ code, else the older free-text code (COMBO-01). */
export function anyTourCode(tour: Pick<GroupTour, 'internalCode' | 'code'>): string | undefined {
  return mvTourCode(tour) ?? tour.code
}

/** "Quý Châu 4N3Đ (MV_THS_TQ_001)", for the lead message staff receive. */
export const nameWithCode = (name: string, code: string | undefined) => (code ? `${name} (${code})` : name)
