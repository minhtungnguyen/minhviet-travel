import type { Metadata } from 'next'
import { StudentLetterPage } from '@/components/student-tours/letter-page'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { LETTER_PATH } from '@/lib/student-tours/letter/model'
import { SITE_URL } from '@/constants/seo'

/** Thư ngỏ gửi nhà trường. Sửa trong Admin → Nội dung trang → "Tour học sinh, sinh viên" → Thư ngỏ. */
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCmsPageContent('tour-hoc-sinh-sinh-vien')
  const L = c.letter
  if (!L.enabled) return { title: 'Không tìm thấy trang', robots: { index: false } }
  const title = `Thư ngỏ gửi Nhà trường: ${L.pdf.programName}`
  const description = L.description.length > 155 ? `${L.description.slice(0, 152).trimEnd()}…` : L.description
  return {
    title,
    description,
    alternates: { canonical: LETTER_PATH },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${LETTER_PATH}`,
      locale: 'vi_VN',
      type: 'website',
      ...(L.cover.src ? { images: [{ url: L.cover.src }] } : {}),
    },
  }
}

export default function StudentLetterRoute() {
  return <StudentLetterPage />
}
