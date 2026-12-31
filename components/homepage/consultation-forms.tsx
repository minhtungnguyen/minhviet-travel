import { Phone, MessageCircle } from 'lucide-react'
import { LeadForm, type GroupProfileFields, type StayFieldsText } from '@/components/homepage/lead-form'
import { SupportHoursText } from '@/components/site/site-info-text'
import type { FinalCtaContent } from '@/types/homepage'
import { toTel } from '@/lib/site-info/site-info'

type ConsultationCopy = FinalCtaContent['corporate'] | FinalCtaContent['individual']

/**
 * Shared render for both consultation form panels — the two exported
 * components below are thin, intent-specific wrappers around this so
 * `OrganizationConsultationForm`/`IndividualConsultationForm` exist as
 * named components (per Sprint UI-03 §IX) without duplicating markup.
 * Submit logic is untouched: both still go through the existing
 * `LeadForm` -> `useLeadForm` -> `submitLeadAction` path.
 */
type FormPrefill = {
  source?: string
  landingIntent?: string
  serviceType?: string
  audienceType?: string
  defaultServiceInterest?: string
  showEventDetails?: boolean
  /** Forwarded straight to `LeadForm`'s own `aiContext` prop — e.g. the /insurance calculator's computed zone/plan/fee summary. */
  aiContext?: string
  /** Tour ghép: the date picked in the calendar (YYYY-MM-DD). */
  departureDate?: string
  /** Hotel pages: stay boxes (dates, rooms, guests). */
  stayFields?: StayFieldsText
  /** Replaces the default submit button text / thank-you message (tour ghép: hold request, not a confirmed seat). */
  submitLabel?: string
  nextSteps?: string
  successMessage?: string
}

function ConsultationFormPanel({
  copy,
  intent,
  serviceOptions,
  phone,
  zaloHref,
  prefill,
  groupProfile,
  titleAs: TitleTag = 'h2',
}: {
  copy: ConsultationCopy
  intent: 'corporate' | 'individual'
  serviceOptions: { value: string; label: string }[]
  phone: string
  zaloHref: string
  prefill?: FormPrefill
  groupProfile?: GroupProfileFields
  /** h3 when a section heading already sits above the tabs (homepage). */
  titleAs?: 'h2' | 'h3'
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="eyebrow text-[11px] font-semibold text-mv-gold-deep">{copy.eyebrow}</p>
        <TitleTag
          className={
            TitleTag === 'h2'
              ? 'mt-2 text-balance font-display text-2xl font-bold leading-tight text-mv-deep-navy sm:text-[1.75rem]'
              : 'mt-2 text-balance font-display text-xl font-bold leading-tight text-mv-deep-navy'
          }
        >
          {copy.title}
        </TitleTag>
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-mv-slate">{copy.description}</p>
      </div>

      <LeadForm intent={intent} serviceOptions={serviceOptions} groupProfile={groupProfile} nextSteps={copy.nextSteps} {...prefill} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm font-semibold text-mv-deep-navy">
        <a href={`tel:${toTel(phone)}`} data-contact="phone" className="flex items-center gap-2 hover:text-mv-journey-blue">
          <Phone className="size-4 text-mv-journey-blue" /> Hotline <SupportHoursText /> {phone}
        </a>
        <span className="hidden h-4 w-px bg-mv-border-soft sm:block" />
        <a href={zaloHref} target="_blank" rel="noopener noreferrer" data-contact="zalo" className="flex items-center gap-2 hover:text-mv-journey-blue">
          <MessageCircle className="size-4 text-mv-journey-blue" /> Zalo
        </a>
      </div>
    </div>
  )
}

export function OrganizationConsultationForm({
  content,
  serviceOptions,
  phone,
  zaloHref,
  prefill,
  groupProfile,
  titleAs,
}: {
  content: FinalCtaContent
  serviceOptions: { value: string; label: string }[]
  phone: string
  zaloHref: string
  prefill?: FormPrefill
  groupProfile?: GroupProfileFields
  titleAs?: 'h2' | 'h3'
}) {
  return (
    <ConsultationFormPanel
      copy={content.corporate}
      intent="corporate"
      serviceOptions={serviceOptions}
      phone={phone}
      zaloHref={zaloHref}
      prefill={prefill}
      groupProfile={groupProfile}
      titleAs={titleAs}
    />
  )
}

export function IndividualConsultationForm({
  content,
  serviceOptions,
  phone,
  zaloHref,
  prefill,
  groupProfile,
  titleAs,
}: {
  content: FinalCtaContent
  serviceOptions: { value: string; label: string }[]
  phone: string
  zaloHref: string
  prefill?: FormPrefill
  groupProfile?: GroupProfileFields
  titleAs?: 'h2' | 'h3'
}) {
  return (
    <ConsultationFormPanel
      copy={content.individual}
      intent="individual"
      serviceOptions={serviceOptions}
      phone={phone}
      zaloHref={zaloHref}
      prefill={prefill}
      groupProfile={groupProfile}
      titleAs={titleAs}
    />
  )
}
