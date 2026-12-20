import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { GROUP_TOUR_PATHS, todayInVietnam } from '@/lib/group-tours/derive'
import { programFileName } from '@/lib/group-tours/program/model'
import { renderProgramPdf } from '@/lib/group-tours/program/render'
import { SITE_URL } from '@/constants/seo'
import type { GroupTour, GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

export const GROUP_TOUR_CMS_KEY_BY_MARKET = { INTERNATIONAL: 'tour-ghep-quoc-te', DOMESTIC: 'tour-ghep-trong-nuoc' } as const satisfies Record<GroupTourMarket, string>

/**
 * PDF response for one tour. Company facts come from Admin → Cài đặt (site
 * info), texts from Admin → Nội dung trang (CMS `program` + `gifts`).
 * `preview` = staff preview from Admin (any status, never cached, inline).
 */
export async function programPdfResponse(tour: GroupTour, options: { preview?: boolean } = {}) {
  const [content, site] = await Promise.all([getCmsPageContent(GROUP_TOUR_CMS_KEY_BY_MARKET[tour.market]), getSiteInfo()])
  const pdf = await renderProgramPdf(
    {
      tour,
      tourUrl: `${SITE_URL}${GROUP_TOUR_PATHS[tour.market]}/${tour.slug}`,
      // Ưu tiên Zalo OA của công ty (Admin → Cài đặt), không có thì dùng Zalo tư vấn.
      zaloUrl: site.channels.find((c) => c.id === 'zalo-oa')?.href || site.zaloChatUrl || undefined,
      site: { legalName: site.legalName, address: site.address, hotline: site.hotline.display, email: site.email, website: site.websiteDisplay },
      texts: content.program,
      giftTexts: content.gifts,
      today: todayInVietnam(),
      // Mã đầy đủ có ký hiệu NCC chỉ cho nhân viên xem trước, file khách tải không có.
      internalCode: options.preview ? tour.internalCode : undefined,
    },
    { useCache: !options.preview },
  )
  const name = programFileName(tour.slug)
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${options.preview ? 'inline' : 'attachment'}; filename="${name}"`,
      'Cache-Control': options.preview ? 'private, no-store' : 'public, max-age=300, s-maxage=300',
      'X-Robots-Tag': 'noindex',
    },
  })
}
