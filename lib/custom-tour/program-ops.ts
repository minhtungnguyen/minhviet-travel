import type { SampleProgram } from '@/lib/custom-tour/sample-programs-content'

/** Starting points of the form in Admin → Tour đoàn thiết kế riêng. */

export function blankProgram(): SampleProgram {
  return {
    slug: '',
    show: false,
    featured: false,
    title: '',
    subtitle: '',
    route: '',
    duration: '',
    days: 2,
    region: 'Miền Bắc',
    audiences: ['Doanh nghiệp'],
    themes: [],
    departFrom: 'Hải Phòng',
    transport: '',
    stay: '',
    groupSize: '',
    summary: '',
    image: { src: '', alt: 'Ảnh chương trình' },
    gallery: [],
    highlights: [],
    itinerary: [{ title: 'Ngày 1: ', meals: '', steps: [{ time: '', text: '' }] }],
    options: [],
    includes: [],
    excludes: [],
    notes: [],
  }
}

/** A copy starts as an unpublished draft: it goes live only when someone publishes it. */
export function copyOfProgram(source: SampleProgram): SampleProgram {
  return { ...structuredClone(source), slug: '', title: `${source.title} (bản sao)`.slice(0, 120), show: false, featured: false }
}
