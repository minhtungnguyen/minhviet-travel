'use client'

import { useState } from 'react'
import { CheckCircle2, MessageCircle, Phone, Send, TriangleAlert } from 'lucide-react'
import { useLeadForm } from '@/hooks/use-lead-form'
import { LeadTrapField } from '@/components/forms/lead-trap-field'
import { useSiteInfo } from '@/components/site/site-info-provider'
import type { BusinessAccountContent } from '@/lib/business-account/business-account-content'
import { cn } from '@/lib/utils'
import { MarketingConsentField } from '@/components/forms/marketing-consent-field'
import { MascotArt } from '@/components/mascot/mascot-art'

const INPUT =
  'h-12 w-full rounded-xl border border-mv-border-soft bg-white px-3.5 text-sm text-mv-deep-navy placeholder:text-mv-slate/60 focus:border-mv-journey-blue focus:outline-none focus:ring-2 focus:ring-mv-sky-cyan/40 aria-invalid:border-destructive'
const LABEL = 'mb-1.5 block text-xs font-bold text-mv-deep-navy'

type Fields = { organization: string; taxCode: string; fullName: string; position: string; phone: string; email: string; need: string; note: string }
const EMPTY: Fields = { organization: '', taxCode: '', fullName: '', position: '', phone: '', email: '', need: '', note: '' }

/**
 * Brief mục 18: "Yêu cầu cấp tài khoản doanh nghiệp". A real lead, not an
 * account: same pipeline as every other form (useLeadForm →
 * submitLeadAction → form_submissions + email + Telegram), tagged
 * BUSINESS_ACCOUNT so sales can tell it apart. Nothing is created in Auth;
 * the visitor is told a person will call to confirm.
 */
export function BusinessAccountForm({ form }: { form: BusinessAccountContent['form'] }) {
  const { state, formAction, isPending } = useLeadForm()
  const site = useSiteInfo()
  // Controlled so nothing typed is lost if the server says "check this field".
  const [f, setF] = useState<Fields>(EMPTY)
  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((c) => ({ ...c, [key]: e.target.value }))
  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined
  const orgMissing = state.status === 'error' && !f.organization.trim()

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-8 text-center shadow-soft-lg ring-1 ring-mv-border-soft" role="status">
        <MascotArt
          variant="formSuccess"
          fallback={
            <span className="grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="size-7" />
            </span>
          }
        />
        <p className="font-display text-xl font-extrabold text-mv-deep-navy">{form.successTitle}</p>
        <p className="max-w-md text-pretty text-sm leading-relaxed text-mv-slate">{form.nextSteps}</p>
        <a href={`tel:${site.hotline.tel}`} data-contact="phone" className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-mv-journey-blue">
          <Phone className="size-4" />
          Cần gấp? Gọi {site.hotline.display}
        </a>
      </div>
    )
  }

  const submit = (formData: FormData) => {
    const extra = [
      f.taxCode.trim() && `Mã số thuế: ${f.taxCode.trim()}`,
      f.position.trim() && `Chức vụ: ${f.position.trim()}`,
      f.note.trim() && `Ghi chú: ${f.note.trim()}`,
    ].filter(Boolean)
    formData.set('message', ['Yêu cầu cấp tài khoản doanh nghiệp', ...extra].join(' | '))
    formData.set('serviceInterestLabel', `Tài khoản doanh nghiệp – ${f.need || 'chưa chọn nhu cầu'}`)
    formAction(formData)
  }

  const error = (key: string) =>
    fieldErrors?.[key] && <span className="mt-1 block text-xs text-destructive">{fieldErrors[key][0]}</span>

  return (
    <form action={submit} className="rounded-3xl bg-white p-5 shadow-soft-lg ring-1 ring-mv-border-soft sm:p-8" aria-label={form.title}>
      <input type="hidden" name="intent" value="corporate" />
      <LeadTrapField />
      <input type="hidden" name="serviceInterest" value="business-account" />
      <input type="hidden" name="source" value="BUSINESS_ACCOUNT" />
      <input type="hidden" name="landingIntent" value="BUSINESS_ACCOUNT_REQUEST" />
      <input type="hidden" name="audienceType" value="CORPORATE" />

      <h2 className="font-display text-xl font-extrabold text-mv-deep-navy sm:text-2xl">{form.title}</h2>
      {form.note && <p className="mt-1 text-sm text-mv-slate">{form.note}</p>}

      {state.status === 'error' && (
        <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>{state.message}</p>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className={LABEL}>Tên công ty / đơn vị *</span>
          <input name="organization" required autoComplete="organization" className={INPUT} value={f.organization} onChange={set('organization')} aria-invalid={orgMissing} />
        </label>
        <label className="block">
          <span className={LABEL}>Mã số thuế</span>
          <input inputMode="numeric" className={INPUT} value={f.taxCode} onChange={set('taxCode')} placeholder="Có thể bổ sung sau" />
        </label>
        <label className="block">
          <span className={LABEL}>Nhu cầu chính *</span>
          <select required className={INPUT} value={f.need} onChange={set('need')}>
            <option value="">Chọn nhu cầu</option>
            {form.needs.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>Người liên hệ *</span>
          <input name="fullName" required autoComplete="name" className={INPUT} value={f.fullName} onChange={set('fullName')} aria-invalid={Boolean(fieldErrors?.fullName)} />
          {error('fullName')}
        </label>
        <label className="block">
          <span className={LABEL}>Chức vụ</span>
          <input autoComplete="organization-title" className={INPUT} value={f.position} onChange={set('position')} />
        </label>
        <label className="block">
          <span className={LABEL}>Số điện thoại / Zalo *</span>
          <input name="phone" type="tel" required autoComplete="tel" className={INPUT} value={f.phone} onChange={set('phone')} aria-invalid={Boolean(fieldErrors?.phone)} />
          {error('phone')}
        </label>
        <label className="block">
          <span className={LABEL}>Email công việc *</span>
          <input name="email" type="email" required autoComplete="email" className={INPUT} value={f.email} onChange={set('email')} aria-invalid={Boolean(fieldErrors?.email)} />
          {error('email')}
        </label>
        <label className="block sm:col-span-2">
          <span className={LABEL}>Ghi chú</span>
          <textarea rows={3} className={cn(INPUT, 'h-auto py-2.5')} value={f.note} onChange={set('note')} placeholder="VD: số đoàn mỗi năm, thời gian dự kiến, điểm đến quan tâm…" />
        </label>
      </div>

      <MarketingConsentField className="mt-5" />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-mv-journey-blue to-mv-sky-cyan px-6 text-sm font-extrabold text-white shadow-[0_12px_30px_-12px_rgb(22_119_210/0.8)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          <Send className="size-4" />
          {isPending ? 'Đang gửi…' : form.submitLabel}
        </button>
        <a
          href={`tel:${site.hotline.tel}`}
          data-contact="phone"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-mv-deep-navy px-5 text-sm font-bold text-white hover:bg-mv-royal-deep"
        >
          <Phone className="size-4" />
          {site.hotline.display}
        </a>
        <a
          href={site.zaloChatUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-contact="zalo"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0068FF] px-5 text-sm font-bold text-white hover:opacity-90"
        >
          <MessageCircle className="size-4" />
          Zalo
        </a>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-mv-slate">{form.nextSteps}</p>
      {form.privacyNote && <p className="mt-1 text-xs leading-relaxed text-mv-slate/80">{form.privacyNote}</p>}
    </form>
  )
}
