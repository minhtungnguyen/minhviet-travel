import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { StudentToursPage } from '@/components/student-tours/student-tours-page'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { STUDENT_TOURS_PATH } from '@/lib/student-tours/student-tours-content'
import { SITE_URL } from '@/constants/seo'

/** Chuyên đề "Học qua trải nghiệm" (owner 21/12/2026). Nội dung: Admin → Nội dung trang → "Tour học sinh, sinh viên". */
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('tour-hoc-sinh-sinh-vien')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: STUDENT_TOURS_PATH },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${STUDENT_TOURS_PATH}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(seo.ogImage) }],
    },
  }
}

export default function TourHocSinhSinhVienPage() {
  return <StudentToursPage />
}
