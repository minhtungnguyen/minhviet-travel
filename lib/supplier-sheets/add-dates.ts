import { upcoming, type SheetProgram } from '@/lib/supplier-sheets/model'
import { followedProgram, namesDiffer, routeDiffers, suggestPrograms, type TourSheetLink } from '@/lib/supplier-sheets/seats'
import type { DatesTarget } from '@/lib/supplier-sheets/store'

/** "6N5Đ", "6 ngày 5 đêm" → 6. Some tables say it in the row's lines or once above the group: "CUNG ĐƯỜNG VÀNG (06 NGÀY 05 ĐÊM)". */
export function rowDays(p: Pick<SheetProgram, 'duration' | 'remark' | 'section'>): number | undefined {
  const found = [p.duration, p.remark, p.section].map((text) => /(\d{1,2})\s*(?:ngày|n)\s*\d{1,2}\s*(?:đêm|đ|d)/i.exec((text ?? '').normalize('NFC'))).find(Boolean)
  return found ? Number(found[1]) : undefined
}

export type AddTarget = { tour: DatesTarget; newDates: string[] }

/**
 * Tours this row's dates can go into, the most alike first: same places in the
 * name in the same order, same number of days, and not already following another table. Pure, tested.
 */
export function addTargets(p: SheetProgram, priceSheetId: string, tours: DatesTarget[], links: TourSheetLink[], programs: SheetProgram[], today: string): AddTarget[] {
  const days = rowDays(p)
  const priced = upcoming(p, today).filter((d) => d.price !== undefined)
  if (p.daily || !priced.length) return []
  return tours
    .flatMap((tour) => {
      const link = links.find((l) => l.tourId === tour.id)
      if ((link && link.priceSheetId !== priceSheetId) || (days && days !== tour.days) || namesDiffer(tour.name, p) || routeDiffers(tour.name, p)) return []
      // The rows it follows already say more about the tour than a name staff rewrote.
      const followed = link && followedProgram(link, programs)
      const alike = suggestPrograms({ name: [tour.name, followed?.name].filter(Boolean).join(' '), dates: [] }, [p], today).length
      return [{ tour, newDates: priced.map((d) => d.date).filter((d) => !tour.dates.includes(d)), alike }]
    })
    .sort((a, b) => b.alike - a.alike || a.tour.name.localeCompare(b.tour.name, 'vi'))
    .map(({ tour, newDates }) => ({ tour, newDates }))
}
