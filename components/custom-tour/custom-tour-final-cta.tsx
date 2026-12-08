import { BrandFinalCta } from '@/components/mv/brand-final-cta'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

export function CustomTourFinalCta({ content }: { content: CustomTourContent['finalCta'] }) {
  return (
    <BrandFinalCta
      eyebrow={content.eyebrow}
      title={content.title}
      description={content.description}
      image={content.image}
      primaryCta={content.primaryCta}
      hotlineLabel={content.hotlineLabel}
    />
  )
}
