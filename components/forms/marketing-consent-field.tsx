'use client'

import { useSiteInfo } from '@/components/site/site-info-provider'
import { cn } from '@/lib/utils'

/**
 * "Đồng ý nhận tin" box for every public lead form. Unticked by default:
 * only an explicit tick counts as consent. The sentence comes from Admin →
 * Cài đặt → Yêu cầu tư vấn (leads.consent_marketing_text) and is posted
 * along with the tick, so the lead keeps the exact wording the visitor saw.
 * Not required: the visitor can still send the form without ticking it.
 */
export function MarketingConsentField({ className, tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  const { consentMarketingText } = useSiteInfo()
  return (
    <label className={cn('flex items-start gap-2.5 text-xs leading-relaxed', tone === 'dark' ? 'text-white/85' : 'text-muted-foreground', className)}>
      <input type="checkbox" name="consentMarketing" value="yes" className="mt-0.5 size-4 shrink-0 accent-mv-journey-blue" />
      <input type="hidden" name="consentText" value={consentMarketingText} />
      <span>{consentMarketingText}</span>
    </label>
  )
}
