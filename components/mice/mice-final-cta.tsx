import { BrandFinalCta } from '@/components/mv/brand-final-cta'
import type { MiceLandingContent } from '@/types/mice'

export function MiceFinalCta({ finalCta }: { finalCta: MiceLandingContent['finalCta'] }) {
  return (
    <BrandFinalCta
      eyebrow={finalCta.eyebrow}
      title={finalCta.headline}
      description={finalCta.description}
      image={finalCta.image}
      primaryCta={finalCta.primaryCta}
      secondaryCta={finalCta.secondaryCta}
    />
  )
}
