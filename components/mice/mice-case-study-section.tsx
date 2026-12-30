import Image from 'next/image'
import { PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import type { MicePageContent } from '@/lib/mice/mice-page-content'

type CaseStudy = MicePageContent['caseStudy']

const FIELDS: { key: 'industry' | 'groupSize' | 'objective' | 'solution'; label: string }[] = [
  { key: 'industry', label: 'Ngành nghề' },
  { key: 'groupSize', label: 'Quy mô đoàn' },
  { key: 'objective', label: 'Mục tiêu' },
  { key: 'solution', label: 'Giải pháp' },
]

/** Admin → Nội dung trang → Sự kiện & MICE → Dự án minh họa. */
export function MiceCaseStudySection({ study }: { study: CaseStudy }) {
  return (
    <section className="section-py-md border-t border-mv-border-soft bg-mv-mist-blue">
      <div className="container-mv">
        <SectionHeader eyebrow={study.eyebrow} title={study.title} className="max-w-2xl" />

        <PhotoGallery photos={viewerPhotos([study.coverImage, ...study.gallery], study.studyTitle)} title={study.studyTitle}>
        <Reveal>
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
            <PhotoTrigger index={0} label={study.coverImage.alt} className="aspect-[4/3] w-full rounded-2xl">
              <Image src={study.coverImage.src} alt={study.coverImage.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </PhotoTrigger>

            <div className="rounded-2xl bg-card p-7 shadow-soft">
              <h3 className="font-display text-xl font-bold text-mv-deep-navy">{study.studyTitle}</h3>

              <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <div key={f.key}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">{f.label}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-mv-slate">{study[f.key]}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 border-t border-border pt-5">
                <dt className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">Cấu phần đã triển khai</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {study.components.map((c) => (
                    <span key={c} className="rounded-full bg-mv-mist-blue px-2.5 py-1 text-xs font-medium text-mv-deep-navy">
                      {c}
                    </span>
                  ))}
                </dd>
              </div>

              {study.gallery.length > 0 && (
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {study.gallery.map((img, i) => (
                    <PhotoTrigger key={img.src} index={i + 1} label={img.alt} className="aspect-square rounded-xl">
                      <Image src={img.src} alt={img.alt} fill sizes="120px" className="object-cover" />
                    </PhotoTrigger>
                  ))}
                </div>
              )}

              <p className="mt-5 text-xs italic leading-relaxed text-mv-slate/80">{study.disclaimer}</p>
            </div>
          </div>
        </Reveal>
        </PhotoGallery>
      </div>
    </section>
  )
}
