'use client'

import { useState } from 'react'
import { CheckCircle2, MessageCircle, Phone, Send, TriangleAlert, X } from 'lucide-react'
import type { CarMode } from '@/lib/car-rental/car-rental-content'
import { tripSummary } from '@/lib/car-rental/car-rental-utils'
import { useLeadForm } from '@/hooks/use-lead-form'
import { LeadTrapField } from '@/components/forms/lead-trap-field'
import { useCarTrip } from '@/components/car-rental/car-trip-provider'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { cn } from '@/lib/utils'
import { MarketingConsentField } from '@/components/forms/marketing-consent-field'
import { MascotArt } from '@/components/mascot/mascot-art'

const INPUT =
  'h-11 w-full rounded-xl border border-mv-border-soft bg-white px-3.5 text-sm text-mv-deep-navy placeholder:text-mv-slate/60 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300/50 aria-invalid:border-destructive'
const LABEL = 'mb-1 block text-xs font-bold text-mv-deep-navy'

/**
 * The page's quote request. Same pipeline as every other form on the site
 * (useLeadForm → submitLeadAction → form_submissions + email + Telegram),
 * tagged CAR_RENTAL so sales can triage it. The trip is written into the
 * message as one readable line. The visitor is told the request was
 * received, never that a car is booked.
 */
export function CarQuoteForm({
  modes,
  vehicles,
  submitLabel,
  nextSteps,
}: {
  modes: { mode: CarMode; title: string }[]
  vehicles: string[]
  submitLabel: string
  nextSteps: string
}) {
  const { trip, update } = useCarTrip()
  const { state, formAction, isPending } = useLeadForm()
  const site = useSiteInfo()
  // Controlled so nothing typed is lost if the server says "check this field".
  const [contact, setContact] = useState({ fullName: '', phone: '', email: '', organization: '', note: '' })
  const set = (key: keyof typeof contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setContact((c) => ({ ...c, [key]: e.target.value }))

  const modeLabel = modes.find((m) => m.mode === trip.mode)?.title ?? trip.mode
  const selfDrive = trip.mode === 'tu-lai'
  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-8 text-center shadow-soft-lg">
        <MascotArt
          variant="formSuccess"
          fallback={
            <span className="grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="size-7" />
            </span>
          }
        />
        <p className="font-display text-xl font-extrabold text-mv-deep-navy">Đã nhận yêu cầu báo giá</p>
        <p className="max-w-md text-sm text-mv-slate">{state.message}</p>
        <p className="max-w-md text-pretty text-sm font-medium text-mv-deep-navy">{nextSteps}</p>
        <a href={`tel:${site.hotline.tel}`} className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-orange-600">
          <Phone className="size-4" />
          Cần gấp? Gọi {site.hotline.display}
        </a>
      </div>
    )
  }

  const submit = (formData: FormData) => {
    const summary = tripSummary(trip, modeLabel)
    const note = contact.note.trim()
    formData.set('message', [summary, note && `Ghi chú của khách: ${note}`].filter(Boolean).join(' | '))
    formData.set('serviceInterestLabel', `Thuê xe – ${modeLabel}`)
    if (!selfDrive && trip.passengers) formData.set('groupSize', `${trip.passengers} khách`)
    formData.set('intent', contact.organization.trim() ? 'corporate' : 'individual')
    formData.set('landingIntent', `CAR_${trip.mode.toUpperCase().replace('-', '_')}`)
    formAction(formData)
  }

  return (
    <form action={submit} className="rounded-3xl bg-white p-5 shadow-soft-lg sm:p-8" aria-label="Yêu cầu báo giá xe">
      <input type="hidden" name="serviceInterest" value="car-rental" />
      <LeadTrapField />
      <input type="hidden" name="source" value="CAR_RENTAL" />
      <input type="hidden" name="serviceType" value="CAR_RENTAL" />

      {state.status === 'error' && (
        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>{state.message}</p>
        </div>
      )}

      {/* Trip */}
      <fieldset>
        <legend className="mb-3 text-xs font-extrabold uppercase tracking-[0.14em] text-amber-700">1. Hành trình</legend>
        {trip.picked && (
          <p className="mb-3 flex items-start justify-between gap-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-mv-deep-navy ring-1 ring-amber-200">
            <span>
              Bạn chọn: <b>{trip.picked}</b>
            </span>
            <button type="button" onClick={() => update({ picked: '' })} aria-label="Bỏ lựa chọn" className="text-mv-slate hover:text-mv-deep-navy">
              <X className="size-4" />
            </button>
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={LABEL}>Hình thức</span>
            <select className={INPUT} value={trip.mode} onChange={(e) => update({ mode: e.target.value as CarMode, picked: '' })}>
              {modes.map((m) => (
                <option key={m.mode} value={m.mode}>
                  {m.title}
                </option>
              ))}
            </select>
          </label>
          <label className={cn('block', selfDrive && 'sm:col-span-2')}>
            <span className={LABEL}>{selfDrive ? 'Nơi nhận xe' : 'Điểm đón'}</span>
            <input className={INPUT} list="car-places" value={trip.from} onChange={(e) => update({ from: e.target.value })} />
          </label>
          {!selfDrive && (
            <label className="block">
              <span className={LABEL}>Điểm đến</span>
              <input className={INPUT} list="car-places" value={trip.to} onChange={(e) => update({ to: e.target.value })} />
            </label>
          )}
          <label className="block">
            <span className={LABEL}>{selfDrive ? 'Ngày nhận xe' : 'Ngày đi'}</span>
            <input type="date" min={todayInVietnam()} className={INPUT} value={trip.date} onChange={(e) => update({ date: e.target.value })} />
          </label>
          <label className="block">
            <span className={LABEL}>Giờ</span>
            <input type="time" className={INPUT} value={trip.time} onChange={(e) => update({ time: e.target.value })} />
          </label>
          {selfDrive ? (
            <label className="block sm:col-span-2">
              <span className={LABEL}>Số ngày thuê</span>
              <input type="number" min={1} className={INPUT} value={trip.days} onChange={(e) => update({ days: e.target.value })} />
            </label>
          ) : (
            <>
              <label className="block">
                <span className={LABEL}>Số khách</span>
                <input type="number" min={1} className={INPUT} value={trip.passengers} onChange={(e) => update({ passengers: e.target.value })} />
              </label>
              <label className="block">
                <span className={LABEL}>Hành lý</span>
                <input className={INPUT} value={trip.luggage} onChange={(e) => update({ luggage: e.target.value })} placeholder="VD: 3 vali lớn" />
              </label>
              <label className="block sm:col-span-2">
                <span className={LABEL}>Loại xe mong muốn</span>
                <select className={INPUT} value={trip.vehicle} onChange={(e) => update({ vehicle: e.target.value })}>
                  <option value="">Chưa rõ, nhờ tư vấn</option>
                  {vehicles.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      </fieldset>

      {/* Contact */}
      <fieldset className="mt-6">
        <legend className="mb-3 text-xs font-extrabold uppercase tracking-[0.14em] text-amber-700">2. Liên hệ</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={LABEL}>Họ và tên *</span>
            <input name="fullName" required className={INPUT} value={contact.fullName} onChange={set('fullName')} aria-invalid={Boolean(fieldErrors?.fullName)} />
            {fieldErrors?.fullName && <span className="mt-1 block text-xs text-destructive">{fieldErrors.fullName[0]}</span>}
          </label>
          <label className="block">
            <span className={LABEL}>Số điện thoại / Zalo *</span>
            <input name="phone" type="tel" required className={INPUT} value={contact.phone} onChange={set('phone')} aria-invalid={Boolean(fieldErrors?.phone)} />
            {fieldErrors?.phone && <span className="mt-1 block text-xs text-destructive">{fieldErrors.phone[0]}</span>}
          </label>
          <label className="block">
            <span className={LABEL}>Email *</span>
            <input name="email" type="email" required className={INPUT} value={contact.email} onChange={set('email')} aria-invalid={Boolean(fieldErrors?.email)} />
            {fieldErrors?.email && <span className="mt-1 block text-xs text-destructive">{fieldErrors.email[0]}</span>}
          </label>
          <label className="block">
            <span className={LABEL}>Công ty (nếu đặt cho doanh nghiệp)</span>
            <input name="organization" className={INPUT} value={contact.organization} onChange={set('organization')} />
          </label>
          <label className="block sm:col-span-2">
            <span className={LABEL}>Ghi chú</span>
            <textarea
              rows={3}
              className={cn(INPUT, 'h-auto py-2.5')}
              value={contact.note}
              onChange={set('note')}
              placeholder="VD: đón ở sân bay, cần ghế trẻ em, đi khứ hồi…"
            />
          </label>
        </div>
      </fieldset>

      <MarketingConsentField className="mt-5" />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-6 text-sm font-extrabold text-mv-deep-navy shadow-[0_12px_30px_-12px_rgba(245,158,11,0.9)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          <Send className="size-4" />
          {isPending ? 'Đang gửi…' : submitLabel}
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
      <p className="mt-3 text-xs leading-relaxed text-mv-slate">{nextSteps}</p>
    </form>
  )
}

/** yyyy-mm-dd of today in Việt Nam (same on server and browser), so the date picker starts at today. */
function todayInVietnam(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
}
