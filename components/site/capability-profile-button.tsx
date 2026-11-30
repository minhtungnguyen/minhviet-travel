import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CompanyFacts } from '@/lib/site-info/site-info'

/**
 * "Tải hồ sơ năng lực": the one download button for the company profile.
 *
 * The PDF link and button text come from Admin → Cài đặt → Công ty
 * (`company.capability_profile_url` / `_label`). Only a public .pdf is
 * accepted there (no Google Drive or other personal-drive links, no
 * image of a licence), so when nothing valid is set the button is simply
 * not rendered — never a dead or private link.
 */
export function CapabilityProfileButton({
  company,
  variant = 'default',
  className,
}: {
  company: Pick<CompanyFacts, 'capabilityProfileUrl' | 'capabilityProfileLabel'>
  variant?: 'default' | 'outline'
  className?: string
}) {
  if (!company.capabilityProfileUrl) return null
  return (
    <Button
      variant={variant}
      size="default"
      className={className}
      render={
        <a href={company.capabilityProfileUrl} target="_blank" rel="noopener" type="application/pdf" />
      }
    >
      <Download className="size-4" aria-hidden /> {company.capabilityProfileLabel}
    </Button>
  )
}
