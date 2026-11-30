import { groupTourParsedSchema, type GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import { japanSakura, koreaSki, taiwan } from '@/lib/group-tours/seed/tours-north-asia'
import { sriLanka, usaEastWest } from '@/lib/group-tours/seed/tours-long-haul'
import { chongqing, guangzhou4n3d, guangzhou5n4d, hongKong, nanning } from '@/lib/group-tours/seed/tours-china'

/**
 * The 10 international tour ghép sent on 2026-11-30, as code.
 *
 * Two jobs:
 * - fallback: /tour-ghep-* and the homepage sections read this when the
 *   group_tours tables are not on the database yet (preview, local dev);
 * - source of database/seeds/0024_group_tours.sql
 *   (scripts/generate-group-tours-seed.mjs), so the database starts with
 *   exactly these rows.
 *
 * Domestic tours (market DOMESTIC) will come from the business later via
 * Admin or the bulk import; none are invented here.
 */
const raw: GroupTour[] = [
  japanSakura,
  taiwan,
  sriLanka,
  koreaSki,
  usaEastWest,
  nanning,
  chongqing,
  guangzhou4n3d,
  guangzhou5n4d,
  hongKong,
]

export const groupToursSeed: GroupTour[] = raw.map((tour) => groupTourParsedSchema.parse(tour))
