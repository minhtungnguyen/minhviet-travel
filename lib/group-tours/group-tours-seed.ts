import { groupTourParsedSchema, type GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import { japanSakura, koreaSki, taiwan } from '@/lib/group-tours/seed/tours-north-asia'
import { sriLanka, usaEastWest } from '@/lib/group-tours/seed/tours-long-haul'
import { chongqing, guangzhou4n3d, guangzhou5n4d, hongKong, nanning } from '@/lib/group-tours/seed/tours-china'
import {
  baiDinhTrangAn,
  caoBangBaBe,
  haGiang2n3d,
  haiPhongHaGiang3n2d,
  phuQuoc3n2d,
  phuQuoc4n3d,
  sapa2n2d,
  sapa3n3d,
} from '@/lib/group-tours/seed/tours-domestic'
import { daNangTours } from '@/lib/group-tours/seed/tours-da-nang'

/**
 * The 10 international and 27 domestic tour ghép sent on 2026-11-30 (8 northern /
 * Phú Quốc, 19 from Đà Nẵng), as code.
 *
 * Two jobs:
 * - fallback: /tour-ghep-* and the homepage sections read this when the
 *   group_tours tables are not on the database yet (preview, local dev);
 * - source of database/seeds/0024_group_tours.sql
 *   (scripts/generate-group-tours-seed.mjs), so the database starts with
 *   exactly these rows.
 *
 * More tours are added by staff in Admin or with the bulk import.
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
  sapa3n3d,
  sapa2n2d,
  haGiang2n3d,
  haiPhongHaGiang3n2d,
  caoBangBaBe,
  baiDinhTrangAn,
  phuQuoc3n2d,
  phuQuoc4n3d,
  ...daNangTours,
]

export const groupToursSeed: GroupTour[] = raw.map((tour) => groupTourParsedSchema.parse(tour))
