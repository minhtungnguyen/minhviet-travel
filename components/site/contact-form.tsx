'use client'

import { useEffect, useRef } from 'react'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { MascotArt } from '@/components/mascot/mascot-art'
import { MVButton } from '@/components/mv/mv-button'
import { useLeadForm } from '@/hooks/use-lead-form'
import { LeadTrapField } from '@/components/forms/lead-trap-field'
import { MarketingConsentField } from '@/components/forms/marketing-consent-field'

export type ContactServiceOption = { id: string; label: string }

/**
 * "Nhu cầu quan tâm" lists the same services as the homepage grid (brief
 * mục 13, passed in from Admin → Trang chủ → Dịch vụ cốt lõi) plus "Khác".
 * `/contact?dich-vu=<id>` pre-selects one, e.g. "Thuê xe" from the menu.
 * The lead stores the visible name, as before.
 */
export function ContactForm({ services }: { services: ContactServiceOption[] }) {
  const { state, formAction, isPending } = useLeadForm()
  const options = [...services, { id: 'other', label: 'Khác' }]
  const selectRef = useRef<HTMLSelectElement>(null)
  const messageRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const id = params.get('dich-vu')
    const match = id ? services.find((s) => s.id === id) : undefined
    if (match && selectRef.current) selectRef.current.value = match.label
    // From "Thiết kế tour riêng đến …" under an article: letters, commas and spaces only.
    const place = params.get('dia-danh')?.trim() ?? ''
    if (/^[\p{L}\p{M}\s,.-]{2,80}$/u.test(place) && messageRef.current && !messageRef.current.value) messageRef.current.value = `Tôi muốn thiết kế tour riêng đến ${place}.`
  }, [services])

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl bg-card p-12 text-center shadow-soft-lg">
        <MascotArt
          variant="formSuccess"
          fallback={
            <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="size-7" />
            </span>
          }
        />
        <h3 className="mt-5 font-display text-xl font-bold text-foreground">Đã ghi nhận yêu cầu</h3>
        <p className="mt-2 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">{state.message}</p>
      </div>
    )
  }

  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <form action={formAction} className="rounded-3xl bg-card p-7 shadow-soft-lg sm:p-9">
      <input type="hidden" name="intent" value="individual" />
      <LeadTrapField />
      <input type="hidden" name="source" value="contact-page" />

      {state.status === 'error' && (
        <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>{state.message}</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-muted-foreground">Họ và tên *</span>
          <input
            required
            name="fullName"
            type="text"
            aria-invalid={Boolean(fieldErrors?.fullName)}
            className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none transition-colors focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-muted-foreground">Đơn vị / Doanh nghiệp</span>
          <input
            name="organization"
            type="text"
            className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none transition-colors focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-muted-foreground">Email *</span>
          <input
            required
            name="email"
            type="email"
            aria-invalid={Boolean(fieldErrors?.email)}
            className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none transition-colors focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-muted-foreground">Số điện thoại *</span>
          <input
            required
            name="phone"
            type="tel"
            aria-invalid={Boolean(fieldErrors?.phone)}
            className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none transition-colors focus:border-primary"
          />
        </label>
      </div>

      <label className="mt-5 block">
        <span className="text-xs font-semibold text-muted-foreground">Nhu cầu quan tâm</span>
        <select
          name="serviceInterest"
          ref={selectRef}
          defaultValue={options[0].label}
          className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none transition-colors focus:border-primary"
        >
          {options.map((s) => (
            <option key={s.id} value={s.label}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-5 block">
        <span className="text-xs font-semibold text-muted-foreground">Nội dung yêu cầu</span>
        <textarea
          name="message"
          ref={messageRef}
          rows={4}
          className="mt-1.5 w-full resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-primary"
        />
      </label>

      <MarketingConsentField className="mt-5" />

      <MVButton type="submit" variant="primary" size="lg" className="mt-6 w-full sm:w-auto" disabled={isPending}>
        {isPending ? 'Đang gửi...' : 'Gửi yêu cầu tư vấn'}
      </MVButton>
    </form>
  )
}
