import { GROUP_TOUR_PATHS } from '@/lib/group-tours/derive'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

/** Public PDF "Chương trình tour chi tiết": /tour-ghep-quoc-te/<slug>/chuong-trinh-tour. */
export const programPdfPath = (tour: Pick<GroupTour, 'market' | 'slug'>) => `${GROUP_TOUR_PATHS[tour.market]}/${tour.slug}/chuong-trinh-tour`

/** Staff preview (any status): /admin/tour-ghep/<id>/chuong-trinh. */
export const programPreviewPath = (id: string) => `/admin/tour-ghep/${id}/chuong-trinh`
