'use client'

import { useState } from 'react'
import { CheckCircle2, Phone, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useLeadForm } from '@/hooks/use-lead-form'
import { LeadTrapField } from '@/components/forms/lead-trap-field'
import { MarketingConsentField } from '@/components/forms/marketing-consent-field'
import { useSiteInfo } from '@/components/site/site-info-provider'
import type { StudentConsultForm } from '@/lib/student-tours/student-tours-content'
import { cn } from '@/lib/utils'

type Option = { value: string; label: string }

const INPUT =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-mv-deep-navy placeholder:text-slate-400 focus:border-mv-journey-blue focus:outline-none focus:ring-2 focus:ring-mv-journey-blue/20 aria-invalid:border-destructive'
const LABEL = 'text-sm font-semibold text-mv-deep-navy'

/**
 * Biểu mẫu riêng của trang tour học sinh, sinh viên (owner 22/12/2026):
 * một biểu mẫu cho nhà trường, giáo viên và Ban đại diện cha mẹ học sinh,
 * thay cho hai tab doanh nghiệp/gia đình dùng chung.
 *
 * Gửi qua cùng một luồng yêu cầu tư vấn (useLeadForm → submitLeadAction),
 * không thêm cột hay bảng: vai trò → guestType, cấp học + số học sinh →
 * groupSize, thời gian → eventDate, điểm đến → eventLocation. Mọi giá trị
 * chọn được gửi bằng nhãn để email/Telegram đọc ra tiếng Việt.
 */
export function StudentConsultationForm({
  form,
  programOptions,
  tags,
  aiContext,
}: {
  form: StudentConsultForm
  programOptions: Option[]
  tags: { source: string; landingIntent: string; serviceType: string }
  /** Trang chương trình: tên chương trình đang xem, gửi kèm cho nhân viên. */
  aiContext?: string
}) {
  const { state, formAction, isPending } = useLeadForm()
  const site = useSiteInfo()
  const [role, setRole] = useState('')
  const [missingRole, setMissingRole] = useState(false)

  const submit = (data: FormData) => {
    const labelOf = (options: Option[], value: FormDataEntryValue | null) =>
      options.find((o) => o.value === value)?.label ?? ''
    data.set('guestType', labelOf(form.roleOptions, data.get('role')))
    const level = labelOf(form.levelOptions, data.get('level'))
    const students = String(data.get('students') ?? '').trim()
    const group = [level, students && `khoảng ${students} học sinh`].filter(Boolean).join(' · ')
    if (group) data.set('groupSize', group)
    if (students) data.set('eventGuestCount', students)
    const program = labelOf(programOptions, data.get('serviceInterest'))
    if (program) data.set('serviceInterestLabel', program)
    data.delete('role')
    data.delete('level')
    data.delete('students')
    formAction(data)
  }

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center" data-testid="student-form-success">
        <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-6" />
        </span>
        <p className="font-heading text-lg font-bold text-mv-deep-navy">{form.successTitle}</p>
        <p className="max-w-sm text-sm text-slate-600">{state.message}</p>
        {form.nextSteps && <p className="max-w-md text-pretty text-sm text-mv-deep-navy">{form.nextSteps}</p>}
      </div>
    )
  }

  const errors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <form
      action={submit}
      onSubmit={(e) => {
        const missing = !new FormData(e.currentTarget).get('role')
        setMissingRole(missing)
        if (missing) e.preventDefault()
      }}
      className="flex flex-col gap-6 p-5 sm:p-8"
      data-testid="student-consultation-form"
    >
      <input type="hidden" name="intent" value="corporate" />
      <input type="hidden" name="source" value={tags.source} />
      <input type="hidden" name="landingIntent" value={tags.landingIntent} />
      <input type="hidden" name="serviceType" value={tags.serviceType} />
      <input type="hidden" name="audienceType" value="SCHOOL" />
      {aiContext && <input type="hidden" name="aiContext" value={aiContext} />}
      <LeadTrapField />

      {state.status === 'error' && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>{state.message}</p>
        </div>
      )}

      {/* 1. Ai đang liên hệ */}
      <fieldset>
        <legend className={LABEL}>
          {form.roleLabel} <span className="text-destructive">*</span>
        </legend>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {form.roleOptions.map((o) => (
            <label
              key={o.value}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium transition',
                role === o.value
                  ? 'border-mv-journey-blue bg-mv-journey-blue/5 text-mv-deep-navy ring-1 ring-mv-journey-blue'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300',
              )}
            >
              <input
                type="radio"
                name="role"
                value={o.value}
                checked={role === o.value}
                onChange={() => {
                  setRole(o.value)
                  setMissingRole(false)
                }}
                className="size-4 accent-mv-journey-blue"
              />
              {o.label}
            </label>
          ))}
        </div>
        {missingRole && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">Vui lòng chọn một mục</p>
        )}
      </fieldset>

      {/* 2. Liên hệ */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.nameLabel} *</span>
          <input name="fullName" required autoComplete="name" className={INPUT} aria-invalid={Boolean(errors?.fullName)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.schoolLabel} *</span>
          <input name="organization" required maxLength={160} placeholder={form.schoolPlaceholder} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.phoneLabel} *</span>
          <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" className={INPUT} aria-invalid={Boolean(errors?.phone)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.emailLabel} *</span>
          <input name="email" type="email" required autoComplete="email" className={INPUT} aria-invalid={Boolean(errors?.email)} />
        </label>
      </div>

      {/* 3. Đoàn học sinh */}
      <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-[1fr_180px]">
        <fieldset>
          <legend className={LABEL}>{form.levelLabel}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {form.levelOptions.map((o) => (
              <label key={o.value} className="cursor-pointer">
                <input type="radio" name="level" value={o.value} className="peer sr-only" />
                <span className="inline-flex rounded-full border border-slate-200 px-3.5 py-1.5 text-sm text-slate-700 transition hover:border-slate-300 peer-checked:border-mv-journey-blue peer-checked:bg-mv-journey-blue peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-mv-journey-blue/40">
                  {o.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.studentsLabel}</span>
          <input name="students" type="number" inputMode="numeric" min={1} max={5000} placeholder={form.studentsPlaceholder} className={INPUT} />
        </label>
      </div>

      <fieldset>
        <legend className={LABEL}>{form.programLabel} *</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {programOptions.map((o, i) => (
            <label key={o.value} className="cursor-pointer">
              <input type="radio" name="serviceInterest" value={o.value} defaultChecked={i === 0} className="peer sr-only" />
              <span className="inline-flex rounded-full border border-slate-200 px-3.5 py-1.5 text-sm text-slate-700 transition hover:border-slate-300 peer-checked:border-mv-journey-blue peer-checked:bg-mv-journey-blue peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-mv-journey-blue/40">
                {o.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.timeLabel}</span>
          <input name="eventDate" maxLength={120} placeholder={form.timePlaceholder} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>{form.placeLabel}</span>
          <input name="eventLocation" maxLength={120} placeholder={form.placePlaceholder} className={INPUT} />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className={LABEL}>{form.messageLabel}</span>
        <textarea
          name="message"
          rows={3}
          maxLength={2000}
          placeholder={form.messagePlaceholder}
          className={cn(INPUT, 'h-auto min-h-24 py-2.5')}
        />
      </label>

      <MarketingConsentField />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-12 items-center justify-center rounded-xl bg-mv-journey-blue px-7 text-sm font-bold text-white shadow-sm transition hover:bg-mv-deep-navy disabled:opacity-60"
        >
          {isPending ? 'Đang gửi…' : form.submitLabel}
        </button>
        {site.hotline.display && (
          <a href={`tel:${site.hotline.tel}`} className="inline-flex items-center gap-2 text-sm font-semibold text-mv-deep-navy hover:text-mv-journey-blue">
            <Phone className="size-4" /> Hoặc gọi {site.hotline.display}
          </a>
        )}
      </div>
      {form.privacyNote && (
        <p className="flex items-start gap-2 text-xs text-slate-500">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" /> {form.privacyNote}
        </p>
      )}
    </form>
  )
}
