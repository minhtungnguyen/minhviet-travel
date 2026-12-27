import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { StudentProgramPage } from '@/components/student-tours/student-program-page'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { studentProgramPath } from '@/lib/student-tours/student-tours-content'
import { findStudentProgram } from '@/lib/student-tours/find-program'
import { SITE_URL } from '@/constants/seo'

/** Trang riêng một chương trình mẫu học sinh. Thêm/sửa/tắt trong Admin → Nội dung trang → "Tour học sinh, sinh viên". */
export const revalidate = 300

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const found = findStudentProgram(await getCmsPageContent('tour-hoc-sinh-sinh-vien'), slug)
  if (!found) return { title: 'Không tìm thấy chương trình', robots: { index: false } }
  const { program: p, level } = found
  const title = `${p.title}: tour trải nghiệm ${level.name}`
  const description = p.summary.length > 155 ? `${p.summary.slice(0, 152).trimEnd()}…` : p.summary
  const path = studentProgramPath(p.slug)
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      locale: 'vi_VN',
      type: 'website',
      ...(p.cover.src ? { images: [{ url: shareImage(p.cover.src) }] } : {}),
    },
  }
}

export default async function StudentProgramRoute({ params }: Props) {
  const { slug } = await params
  return <StudentProgramPage slug={slug} />
}
