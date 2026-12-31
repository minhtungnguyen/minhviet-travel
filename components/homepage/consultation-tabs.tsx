'use client'

import { Tabs, TabsList, TabsTab, TabsPanel } from '@/components/ui/tabs'
import { OrganizationConsultationForm, IndividualConsultationForm } from '@/components/homepage/consultation-forms'
import type { FinalCtaContent } from '@/types/homepage'
import type { StayFieldsText } from '@/components/homepage/lead-form'
import { useSiteInfo } from '@/components/site/site-info-provider'

/**
 * Targets `data-[active]` (not `data-[selected]`) — the real attribute
 * Base UI's Tabs.Tab sets on activation, confirmed by inspecting the
 * rendered DOM. `components/ui/tabs.tsx`'s own default classes target
 * `data-selected`, which Base UI never sets (see CHANGELOG_UI_01.md,
 * Sprint UI-01 "Hotfix — Consultation Form Tabs"), so that default is
 * dead code here too and gets fully overridden with `!important`.
 */
/**
 * `whitespace-nowrap` + `shrink-0` are load-bearing: without them, the
 * full-length Vietnamese labels wrap inside the fixed-height pill at
 * narrow widths and visually clip (only the last line stays inside the
 * pill's box) instead of growing the pill taller. Letting `TabsList`
 * scroll horizontally (below) is the trade-off that avoids that.
 */
const TAB_TRIGGER_CLASS =
  'min-w-0 shrink-0 rounded-full px-3 py-2.5 text-center text-xs font-semibold leading-tight sm:whitespace-nowrap sm:px-5 sm:text-sm transition-colors duration-mv-fast outline-none data-[active]:!bg-mv-journey-blue data-[active]:!text-white data-[active]:shadow-soft not-data-[active]:!text-mv-slate not-data-[active]:hover:!text-mv-deep-navy focus-visible:ring-2 focus-visible:ring-mv-sky-cyan/60'

/**
 * `keepMounted` on both panels is the fix for the brief's "không mất dữ
 * liệu đã nhập nếu người dùng chuyển tab rồi quay lại" requirement — Base
 * UI's default behavior unmounts the inactive panel (confirmed in
 * CHANGELOG_UI_01.md's Sprint UI-01 hotfix note), which would silently
 * wipe any half-filled field the moment someone switched tabs. With
 * `keepMounted`, the inactive form stays in the DOM (hidden via the
 * primitive's own `hidden` attribute — real display:none, not a fake
 * div toggle) so its uncontrolled input values survive the switch.
 * `role`/`aria-selected`/`aria-controls`/id pairing and ArrowLeft/Right +
 * Enter/Space keyboard activation all come from the primitive itself.
 */
export function ConsultationTabs({
  content,
  serviceOptions,
  defaultTab = 'organization',
  prefill,
  homepageFields = false,
  groupSize = false,
}: {
  content: FinalCtaContent
  serviceOptions: { value: string; label: string }[]
  /** Which tab opens by default — a landing page whose audience is exclusively organizations can still show both tabs but start on "organization". */
  defaultTab?: 'organization' | 'individual'
  /** CRM-routing metadata forwarded as hidden fields on whichever panel the visitor submits — see `LeadForm`. */
  prefill?: {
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
  /**
   * Homepage (brief items 08/09): each tab uses its own "Nhu cầu quan tâm"
   * list from Admin instead of `serviceOptions`, adds group size (and guest
   * profile + extra interests for organisations), and shows the optional
   * `content.title` above the tabs.
   */
  homepageFields?: boolean
  /** Only the group size box of `homepageFields` (tour ghép whose seats must be asked: the supplier wants the number). */
  groupSize?: boolean
}) {
  const heading = homepageFields ? content.title?.trim() : undefined
  const titleAs = heading ? 'h3' : 'h2'
  const corporate = content.corporate
  const individual = content.individual
  // Brief item 11: one hotline and one Zalo across the site. Admin → Cài đặt
  // is the source; a CMS value here is only an explicit per-block override.
  const site = useSiteInfo()
  const phone = content.phone?.trim() || site.hotline.display
  const zaloHref = content.zaloHref?.trim() || site.zaloChatUrl

  return (
    <Tabs defaultValue={defaultTab} className="flex flex-col gap-5">
      {heading && (
        <h2 className="text-balance font-display text-2xl font-bold leading-tight text-mv-deep-navy sm:text-3xl">{heading}</h2>
      )}
      <TabsList
        className="grid w-full max-w-full grid-cols-2 gap-1 rounded-full border border-mv-border-soft bg-white p-1 sm:inline-flex sm:w-fit"
        aria-label="Chọn loại yêu cầu tư vấn"
      >
        <TabsTab value="organization" className={TAB_TRIGGER_CLASS}>
          {content.corporate.label}
        </TabsTab>
        <TabsTab value="individual" className={TAB_TRIGGER_CLASS}>
          {content.individual.label}
        </TabsTab>
      </TabsList>

      <TabsPanel value="organization" keepMounted>
        <OrganizationConsultationForm
          content={content}
          serviceOptions={homepageFields ? corporate.serviceOptions : serviceOptions}
          titleAs={titleAs}
          groupProfile={
            homepageFields
              ? {
                  groupSizeLabel: corporate.groupSizeLabel,
                  groupSizePlaceholder: corporate.groupSizePlaceholder,
                  guestTypeLabel: corporate.guestTypeLabel,
                  guestTypeOptions: corporate.guestTypeOptions,
                  extraInterestsLabel: corporate.extraInterestsLabel,
                  extraInterests: corporate.extraInterests,
                }
              : groupSize
                ? { groupSizeLabel: corporate.groupSizeLabel, groupSizePlaceholder: corporate.groupSizePlaceholder }
                : undefined
          }
          phone={phone}
          zaloHref={zaloHref}
          prefill={prefill}
        />
      </TabsPanel>
      <TabsPanel value="individual" keepMounted>
        <IndividualConsultationForm
          content={content}
          serviceOptions={homepageFields ? individual.serviceOptions : serviceOptions}
          titleAs={titleAs}
          groupProfile={
            homepageFields || groupSize
              ? { groupSizeLabel: individual.groupSizeLabel, groupSizePlaceholder: individual.groupSizePlaceholder }
              : undefined
          }
          phone={phone}
          zaloHref={zaloHref}
          prefill={prefill}
        />
      </TabsPanel>
    </Tabs>
  )
}
