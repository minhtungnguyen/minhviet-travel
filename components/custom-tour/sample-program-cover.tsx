import Image from 'next/image'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SampleProgram } from '@/lib/custom-tour/sample-programs-content'

/** One bright gradient per region, used while a program has no photo yet. */
const REGION_TONE: Record<SampleProgram['region'], string> = {
  'Hải Phòng – Cát Bà': 'from-cyan-500 via-sky-500 to-blue-700',
  'Miền Bắc': 'from-emerald-500 via-teal-600 to-cyan-800',
  'Miền Trung': 'from-sky-400 via-blue-500 to-indigo-700',
  'Tây Nguyên': 'from-amber-400 via-orange-500 to-rose-600',
  'Miền Nam': 'from-rose-400 via-fuchsia-500 to-purple-700',
  'Liên tuyến': 'from-violet-500 via-indigo-600 to-blue-800',
}

/**
 * Program photo, or, while Minh Việt has not sent one, a coloured frame with
 * the route drawn over hills and waves, so the page never shows a broken image.
 */
export function SampleProgramCover({
  program,
  sizes,
  priority = false,
  className,
  imageClassName,
}: {
  program: Pick<SampleProgram, 'image' | 'region' | 'route'>
  sizes: string
  priority?: boolean
  className?: string
  imageClassName?: string
}) {
  if (program.image.src) {
    return (
      <div className={cn('relative overflow-hidden', className)}>
        <Image src={program.image.src} alt={program.image.alt} fill priority={priority} sizes={sizes} className={cn('object-cover', imageClassName)} />
      </div>
    )
  }
  return (
    <div role="img" aria-label={program.image.alt} className={cn('relative overflow-hidden bg-gradient-to-br', REGION_TONE[program.region], className)}>
      <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <circle cx="320" cy="70" r="34" fill="white" opacity="0.28" />
        <path d="M0 210 L70 130 L120 175 L190 95 L265 180 L320 140 L400 200 L400 300 L0 300 Z" fill="white" opacity="0.14" />
        <path d="M0 245 Q50 228 100 245 T200 245 T300 245 T400 245 L400 300 L0 300 Z" fill="white" opacity="0.2" />
        <path d="M0 268 Q50 252 100 268 T200 268 T300 268 T400 268 L400 300 L0 300 Z" fill="white" opacity="0.18" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex items-start gap-1.5 p-4 pb-12 text-white/95">
        <MapPin className="mt-0.5 size-4 shrink-0" />
        <span className="line-clamp-2 text-sm font-semibold leading-snug drop-shadow">{program.route}</span>
      </div>
    </div>
  )
}
