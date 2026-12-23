import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { buildLetterModel, LETTER_FILE_NAME } from '@/lib/student-tours/letter/model'
import { renderLetterPdf } from '@/lib/student-tours/letter/render'
import { STUDENT_TOURS_PATH } from '@/lib/student-tours/student-tours-content'
import { SITE_URL } from '@/constants/seo'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Thư ngỏ gửi nhà trường (PDF). Mặc định mở xem ngay trong trình duyệt;
 * `?tai=1` để tải về. Tắt ở CMS (letter.enabled) thì trả 404.
 */
export async function GET(request: Request) {
  const [c, site] = await Promise.all([getCmsPageContent('tour-hoc-sinh-sinh-vien'), getSiteInfo()])
  if (!c.letter.enabled) return new Response('Not found', { status: 404 })
  const model = buildLetterModel(c, {
    legalName: site.legalName,
    address: site.address,
    hotline: site.hotline.display,
    email: site.email,
    website: site.websiteDisplay,
  })
  const pdf = await renderLetterPdf(model, {
    pageUrl: `${SITE_URL}${STUDENT_TOURS_PATH}`,
    zaloUrl: site.channels.find((ch) => ch.id === 'zalo-oa')?.href || site.zaloChatUrl || undefined,
  })
  const download = new URL(request.url).searchParams.get('tai') === '1'
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${LETTER_FILE_NAME}"`,
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      'X-Robots-Tag': 'noindex',
    },
  })
}
