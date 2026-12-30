import type { StudentProgram } from '@/lib/student-tours/student-tours-content'

/** Starting points of the form in Admin → Tour học sinh, sinh viên. */

export function blankStudentProgram(level: string): StudentProgram {
  return {
    slug: '',
    level,
    title: '',
    subtitle: '',
    grades: '',
    duration: '1 ngày',
    route: '',
    cover: { src: '', alt: 'Ảnh chương trình' },
    coverKind: 'none',
    tone: 'heritage',
    tags: [{ label: '', tone: 'heritage' }],
    summary: '',
    highlights: [],
    goals: [],
    schedule: [],
    services: [],
    gallery: [],
    posterUrl: '',
    featured: false,
    published: false,
  }
}

/** A copy starts as an unpublished draft: it goes live only when someone publishes it. */
export function copyOfStudentProgram(source: StudentProgram): StudentProgram {
  return { ...structuredClone(source), slug: '', title: `${source.title} (bản sao)`.slice(0, 120), published: false, featured: false }
}
