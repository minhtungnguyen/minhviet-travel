'use client'

import { useState } from 'react'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { useLeadForm } from '@/hooks/use-lead-form'
import { LeadTrapField } from '@/components/forms/lead-trap-field'
import type { FormOption } from '@/types/homepage'
import { MarketingConsentField } from '@/components/forms/marketing-consent-field'
import { MascotArt } from '@/components/mascot/mascot-art'

export type GroupProfileFields = {
  groupSizeLabel: string
  groupSizePlaceholder?: string
  guestTypeLabel?: string
  guestTypeOptions?: FormOption[]
  extraInterestsLabel?: string
  extraInterests?: FormOption[]
}

/** Labels of the hotel stay boxes (Admin → Nội dung trang → Khách sạn, section "quoteForm"). */
export type StayFieldsText = {
  title: string
  checkIn: string
  checkOut: string
  rooms: string
  adults: string
  children: string
  childAges: string
  childAgesPlaceholder: string
}

/** Today in Vietnam as yyyy-mm-dd, the earliest check-in a visitor can pick. */
function todayInVietnam() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
}

/**
 * Check-in/out, rooms, adults, children and their ages for a hotel quote
 * (audit 20/12, mục G). All optional; stored in the lead's payload.
 */
function StayFields({ text }: { text: StayFieldsText }) {
  const [checkIn, setCheckIn] = useState('')
  const [children, setChildren] = useState('')
  const today = todayInVietnam()
  return (
    <fieldset className="flex flex-col gap-4 border-t border-border pt-4" data-testid="stay-fields">
      <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{text.title}</legend>
      <div className="grid grid-cols-2 gap-4">
        <Field name="stayCheckIn">
          <FieldLabel>{text.checkIn}</FieldLabel>
          <Input name="stayCheckIn" type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </Field>
        <Field name="stayCheckOut">
          <FieldLabel>{text.checkOut}</FieldLabel>
          <Input name="stayCheckOut" type="date" min={checkIn || today} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Field name="stayRooms">
          <FieldLabel>{text.rooms}</FieldLabel>
          <Input name="stayRooms" type="number" inputMode="numeric" min={1} max={200} placeholder="1" />
        </Field>
        <Field name="stayAdults">
          <FieldLabel>{text.adults}</FieldLabel>
          <Input name="stayAdults" type="number" inputMode="numeric" min={1} max={1000} placeholder="2" />
        </Field>
        <Field name="stayChildren">
          <FieldLabel>{text.children}</FieldLabel>
          <Input name="stayChildren" type="number" inputMode="numeric" min={0} max={500} placeholder="0" value={children} onChange={(e) => setChildren(e.target.value)} />
        </Field>
      </div>
      {Number(children) > 0 && (
        <Field name="stayChildAges">
          <FieldLabel>{text.childAges}</FieldLabel>
          <Input name="stayChildAges" placeholder={text.childAgesPlaceholder} maxLength={120} />
        </Field>
      )}
    </fieldset>
  )
}

export function LeadForm({
  intent,
  serviceOptions,
  aiContext,
  departureDate,
  source,
  landingIntent,
  serviceType,
  audienceType,
  defaultServiceInterest,
  showEventDetails = false,
  groupProfile,
  nextSteps,
  stayFields,
  submitLabel,
  successMessage,
}: {
  intent: 'corporate' | 'individual'
  serviceOptions: { value: string; label: string }[]
  aiContext?: string
  /** Tour ghép: the date picked in the calendar (YYYY-MM-DD). */
  departureDate?: string
  /** CRM origin tag, e.g. "CUSTOM_TOUR_LANDING". Defaults server-side to "homepage" when omitted. */
  source?: string
  /** CRM routing tag distinct from `intent` (which is the corporate/individual panel choice), e.g. "CUSTOM_DESIGN". */
  landingIntent?: string
  serviceType?: string
  /** e.g. "ORGANIZATION" — a coarser CRM segment than `intent`, set by a landing page. */
  audienceType?: string
  /** Overrides the "Nhu cầu quan tâm" select's default selection — must match one of `serviceOptions`' values. */
  defaultServiceInterest?: string
  /**
   * Renders 4 extra optional inputs (guest count / date / location /
   * budget) under a "Thông tin bổ sung" group — off by default so the
   * Homepage and `/tour-thiet-ke` forms are unaffected; the `/mice`
   * landing page turns it on for a richer V1 form per its brief §XVII.
   */
  showEventDetails?: boolean
  /**
   * Brief items 08/09 (homepage): group size for both tabs, plus guest
   * profile and extra interests for organisations. Each list renders only
   * when it has entries. Values are posted as their labels so email and
   * Telegram read in plain Vietnamese.
   */
  groupProfile?: GroupProfileFields
  /** "What happens after I send this?" — shown under the button and on the thank-you card. */
  nextSteps?: string
  /** Hotel pages: adds the stay boxes (dates, rooms, adults, children). */
  stayFields?: StayFieldsText
  /** Replaces the default submit button text / thank-you message (tour ghép: hold request, not a confirmed seat). */
  submitLabel?: string
  successMessage?: string
}) {
  const { state, formAction, isPending } = useLeadForm()
  // Checked in the browser first: a server round-trip would reset the form
  // and wipe what the visitor already typed just to say "pick a need".
  const [missingService, setMissingService] = useState(false)

  // Email/Telegram show what the visitor saw ("Tour ghép trong nước"),
  // never the internal value ("tour-ghep-trong-nuoc"); values stay as-is
  // for the CRM.
  const submit = (formData: FormData) => {
    const labelOf = (options: FormOption[] | undefined, value: FormDataEntryValue | null) =>
      options?.find((option) => option.value === value)?.label
    const serviceLabel = labelOf(serviceOptions, formData.get('serviceInterest'))
    if (serviceLabel) formData.set('serviceInterestLabel', serviceLabel)
    const guestLabel = labelOf(groupProfile?.guestTypeOptions, formData.get('guestType'))
    if (guestLabel) formData.set('guestType', guestLabel)
    else formData.delete('guestType')
    const extras = formData
      .getAll('extraInterests')
      .map((value) => labelOf(groupProfile?.extraInterests, value))
      .filter(Boolean)
    formData.delete('extraInterests')
    if (extras.length > 0) formData.set('extraInterests', extras.join(', '))
    formAction(formData)
  }

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-8 text-center shadow-soft-lg">
        <MascotArt
          variant="formSuccess"
          fallback={
            <span className="grid size-12 place-items-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-6" />
            </span>
          }
        />
        <p className="font-display text-lg font-bold text-mv-deep-navy">Đã ghi nhận yêu cầu</p>
        <p className="max-w-sm text-sm text-muted-foreground">{successMessage ?? state.message}</p>
        {!successMessage && nextSteps && <p className="max-w-sm text-pretty text-sm text-mv-deep-navy">{nextSteps}</p>}
      </div>
    )
  }

  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <form
      action={submit}
      onSubmit={(event) => {
        const missing = !new FormData(event.currentTarget).get('serviceInterest')
        setMissingService(missing)
        if (missing) event.preventDefault()
      }} className="flex flex-col gap-4 rounded-2xl bg-card p-6 shadow-soft-lg sm:p-8">
      <input type="hidden" name="intent" value={intent} />
      <LeadTrapField />
      {aiContext && <input type="hidden" name="aiContext" value={aiContext} />}
      {departureDate && <input type="hidden" name="departureDate" value={departureDate} />}
      {source && <input type="hidden" name="source" value={source} />}
      {landingIntent && <input type="hidden" name="landingIntent" value={landingIntent} />}
      {serviceType && <input type="hidden" name="serviceType" value={serviceType} />}
      {audienceType && <input type="hidden" name="audienceType" value={audienceType} />}

      {state.status === 'error' && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>{state.message}</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="fullName" invalid={Boolean(fieldErrors?.fullName)}>
          <FieldLabel>Họ và tên *</FieldLabel>
          <Input name="fullName" required aria-invalid={Boolean(fieldErrors?.fullName)} />
        </Field>
        {intent === 'corporate' && (
          <Field name="organization">
            <FieldLabel>Đơn vị / Doanh nghiệp</FieldLabel>
            <Input name="organization" />
          </Field>
        )}
        <Field name="email" invalid={Boolean(fieldErrors?.email)}>
          <FieldLabel>Email *</FieldLabel>
          <Input name="email" type="email" required aria-invalid={Boolean(fieldErrors?.email)} />
        </Field>
        <Field name="phone" invalid={Boolean(fieldErrors?.phone)}>
          <FieldLabel>Số điện thoại *</FieldLabel>
          <Input name="phone" type="tel" required aria-invalid={Boolean(fieldErrors?.phone)} />
        </Field>
      </div>

      <div className={groupProfile ? 'grid gap-4 sm:grid-cols-2' : 'contents'}>
        <Field name="serviceInterest" invalid={missingService || Boolean(fieldErrors?.serviceInterest)}>
          <FieldLabel>Nhu cầu quan tâm *</FieldLabel>
          <Select
            name="serviceInterest"
            // `items` lets the closed trigger show the label ("Du thuyền"), not the raw value ("cruises").
            items={serviceOptions}
            // Nothing is pre-selected unless a landing page asks for it (brief item 09:
            // a family visitor must not land on "Tour đoàn" by default).
            defaultValue={defaultServiceInterest ?? null}
            onValueChange={() => setMissingService(false)}
          >
            <SelectTrigger aria-label="Nhu cầu quan tâm" aria-invalid={missingService || Boolean(fieldErrors?.serviceInterest)}>
              <SelectValue placeholder="Chọn nhu cầu">
                {(value: string | null) =>
                  (value && serviceOptions.find((option) => option.value === value)?.label) || 'Chọn nhu cầu'
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {serviceOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(missingService || fieldErrors?.serviceInterest) && (
            <p role="alert" className="text-xs text-destructive">Vui lòng chọn nhu cầu quan tâm</p>
          )}
        </Field>
        {groupProfile && (
          <Field name="groupSize">
            <FieldLabel>{groupProfile.groupSizeLabel}</FieldLabel>
            <Input name="groupSize" placeholder={groupProfile.groupSizePlaceholder} maxLength={120} />
          </Field>
        )}
      </div>

      {groupProfile?.guestTypeOptions && groupProfile.guestTypeOptions.length > 0 && (
        <Field name="guestType">
          <FieldLabel>{groupProfile.guestTypeLabel}</FieldLabel>
          <Select name="guestType" items={groupProfile.guestTypeOptions} defaultValue={null}>
            <SelectTrigger aria-label={groupProfile.guestTypeLabel}>
              <SelectValue placeholder="Chọn đối tượng (không bắt buộc)">
                {(value: string | null) =>
                  (value && groupProfile.guestTypeOptions?.find((option) => option.value === value)?.label) ||
                  'Chọn đối tượng (không bắt buộc)'
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {groupProfile.guestTypeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      {groupProfile?.extraInterests && groupProfile.extraInterests.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-foreground">{groupProfile.extraInterestsLabel}</legend>
          <div className="flex flex-wrap gap-2">
            {groupProfile.extraInterests.map((option) => (
              <label
                key={option.value}
                className="cursor-pointer select-none rounded-full border border-border bg-background px-3.5 py-2 text-sm text-mv-deep-navy transition-colors hover:border-mv-journey-blue has-[:checked]:border-mv-journey-blue has-[:checked]:bg-mv-journey-blue has-[:checked]:text-white has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30"
              >
                <input type="checkbox" name="extraInterests" value={option.value} className="sr-only" />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {showEventDetails && (
        <div className="flex flex-col gap-4 border-t border-border pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Thông tin bổ sung (không bắt buộc)
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="eventGuestCount">
              <FieldLabel>Số lượng khách dự kiến</FieldLabel>
              <Input name="eventGuestCount" placeholder="Ví dụ: 150 khách" />
            </Field>
            <Field name="eventDate">
              <FieldLabel>Thời gian dự kiến</FieldLabel>
              <Input name="eventDate" placeholder="Ví dụ: Quý 3/2026" />
            </Field>
            <Field name="eventLocation">
              <FieldLabel>Địa điểm dự kiến</FieldLabel>
              <Input name="eventLocation" placeholder="Ví dụ: Hạ Long, Đà Nẵng..." />
            </Field>
            <Field name="eventBudget">
              <FieldLabel>Ngân sách dự kiến</FieldLabel>
              <Input name="eventBudget" placeholder="Ví dụ: 500 triệu" />
            </Field>
          </div>
        </div>
      )}

      {stayFields && <StayFields text={stayFields} />}

      <Field name="message">
        <FieldLabel>{showEventDetails ? 'Nội dung yêu cầu / Mục tiêu chương trình' : 'Nội dung yêu cầu'}</FieldLabel>
        <Textarea name="message" rows={4} />
      </Field>

      <MarketingConsentField />

      <Button type="submit" variant="journey" size="lg" className="mt-2 w-full sm:w-auto" disabled={isPending}>
        {isPending ? 'Đang gửi...' : (submitLabel ?? 'Gửi yêu cầu tư vấn')}
      </Button>
      {nextSteps && <p className="text-pretty text-xs leading-relaxed text-muted-foreground">{nextSteps}</p>}
    </form>
  )
}
