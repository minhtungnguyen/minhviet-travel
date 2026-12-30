'use client'

import Link from 'next/link'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, RotateCcw, Search, ShieldCheck, Sparkles, XCircle } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { AutoRefresh } from '@/components/admin/ai-import/auto-refresh'
import { JobStatusBadge } from '@/components/admin/ai-import/job-status-badge'
import { PipelineCard } from '@/components/admin/pipeline/pipeline-card'
import { REASON_MIN } from '@/lib/pipelines/evaluate'
import type { PipelineView } from '@/lib/pipelines/types'
import { importTourAction, rejectJobAction, rejectTourAction, rerunJobAction, saveReviewAction, type AiImportActionResult } from '@/app/admin/nhap-ai/actions'
import { AI_PRODUCT_LABEL, flagKey, type AiImportJob } from '@/lib/ai-import/job-model'
import { aiErrorHint, aiErrorLabel } from '@/lib/ai-import/errors'
import { countFlags, flagKind, isTickable, type FlagKind, type ImportFlag } from '@/lib/ai-import/group-tours/checks'
import type { TourGate } from '@/lib/ai-import/group-tours/decide'
import { AI_EVENT_STEP_LABEL, describeEvent, type AiImportEvent, type AiImportItem } from '@/lib/ai-import/item-model'
import { TourDecision, type DecisionRights } from '@/components/admin/ai-import/tour-decision'
import { HotelImportReview, type HotelReviewItem, type HotelReviewRights } from '@/components/admin/ai-import/hotel-import-review'
import type { LevelOption } from '@/components/admin/student-tours/student-program-fields'
import { ProgramImportReview, type ProgramReviewRights } from '@/components/admin/ai-import/program-import-review'
import { TourPickups } from '@/components/admin/ai-import/tour-pickups'
import { ExtractionForm, updateTour } from '@/components/admin/ai-import/extraction-form'
import { GalleryEditor } from '@/components/admin/group-tours/gallery-editor'
import type { GroupTourImage } from '@/modules/group-tours/schemas/group-tour.schema'
import type { AiExtraction } from '@/lib/ai-import/group-tours/ai-schema'
import type { CompareResult } from '@/lib/ai-import/group-tours/compare'
import type { AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import type { ImportTour } from '@/lib/group-tours/import-format'
import { foldAccents } from '@/lib/ai-import/text'
import { cn } from '@/lib/utils'
import { tourCompleteness } from '@/lib/group-tours/completeness'
import { todayInVietnam, transportLabels } from '@/lib/group-tours/derive'
import { CompletenessList } from '@/components/admin/group-tours/completeness-list'
import { GROUP_TOUR_RULES_SUMMARY, GROUP_TOUR_RULES_UPDATED_AT, readBeforeRules } from '@/lib/ai-import/group-tours/rules-version'

export type ReviewTour = {
  index: number
  raw: Record<string, unknown>
  draft: ImportTour | null
  source: AiTour | null
  compareWith: { id: string; name: string; status: string } | null
  comparison: CompareResult | null
  /** What may be done with this tour (lib/ai-import/group-tours/decide), from the saved checks. */
  gate: TourGate
  /** Its decision (ai_import_items), if any. */
  item: AiImportItem | null
}

type Props = {
  job: AiImportJob
  tours: ReviewTour[]
  existingOptions: { id: string; name: string; market: string }[]
  canApprove: boolean
  canRun: boolean
  isOwnJob: boolean
  /** False while the "cầu dao" is open or the monthly budget is spent: "Chạy lại" would only fail again. */
  canRetryNow: boolean
  /** Why retrying is paused (shown instead of the button). */
  pausedReason?: string
  /** Step card (lib/pipelines), built on the server. */
  pipeline?: PipelineView
  /** Migration 0051 (decisions per tour + step log) is on the server. */
  r2Ready: boolean
  /** ai_import.accept_incomplete + group_tour.publish. */
  canPublishNow: boolean
  /** ai_import.self_approve. */
  canSelfApprove: boolean
  events: AiImportEvent[]
  /** actor id → display name, for the step log. */
  names: Record<string, string>
  /** Area names of the shared catalogue, suggested while typing. */
  pickupAreas?: string[]
  /** Khách sạn & Resort jobs (migration 0055). */
  hotel?: {
    items: HotelReviewItem[]
    hotelOptions: { id: string; name: string; status: string; hasSupplier: boolean }[]
    areas: { id: string; name: string; region?: string }[]
    suppliers: { id: string; code: string; name: string }[]
    rights: HotelReviewRights
  }
  /** Tour thiết kế riêng jobs (migration 0079). */
  program?: { items: AiImportItem[]; rights: ProgramReviewRights; levels?: LevelOption[] }
}

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'
const money = (n: unknown) => (typeof n === 'number' ? `${n.toLocaleString('vi-VN')}đ` : '—')
const dmy = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso)
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const LEVEL_STYLE: Record<ImportFlag['level'], string> = {
  red: 'border-red-200 bg-red-50 text-red-800',
  yellow: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
}
const KIND_BADGE: Partial<Record<FlagKind, { label: string; className: string }>> = {
  leak: { label: 'Phải sửa', className: 'bg-red-600 text-white' },
  wrong: { label: 'Có thể sai', className: 'bg-red-100 text-red-800' },
  missing: { label: 'Thiếu trong file', className: 'bg-amber-200 text-amber-950' },
}
const OUTCOME_STYLE: Record<AiImportEvent['outcome'], string> = { ok: 'text-emerald-700', warning: 'text-amber-700', failed: 'text-red-700' }

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h2 className="font-display text-lg font-bold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

/** Extracted file text with a search box; "Tìm trong file" buttons fill it. */
function SourcePanel({ job, query, setQuery }: { job: AiImportJob; query: string; setQuery: (q: string) => void }) {
  const needle = foldAccents(query).replace(/\s*[|/]\s*/g, ' ').slice(0, 24).trim()
  const digits = query.replace(/\D/g, '')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = box.current
    const first = container?.querySelector<HTMLElement>('[data-hit="yes"]')
    if (container && first) container.scrollTop = first.offsetTop - container.offsetTop - 80
  }, [query])
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm lg:sticky lg:top-20 lg:self-start">
      <h2 className="font-display text-base font-bold text-foreground">File gốc</h2>
      {job.options.source && (
        <p className="text-xs text-muted-foreground">
          Lấy từ bảng của <Link href={`/admin/nha-cung-cap/${job.options.source.supplierId}`} className="font-semibold text-mv-journey-blue hover:underline">{job.options.source.supplierNames[0] ?? 'nhà cung cấp'}</Link>, dòng “{job.options.source.programName}”. Khi nhập, tour tự ghi nhà cung cấp và tự theo dòng này.
        </p>
      )}
      <ul className="space-y-1.5 text-sm">
        {job.sourceFiles.map((f, i) => (
          <li key={f.path}>
            <a href={`/admin/nhap-ai/${job.id}/file/${i}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-mv-journey-blue hover:underline">
              <FileText className="size-4" /> {f.name} <ExternalLink className="size-3.5" />
            </a>
          </li>
        ))}
      </ul>
      {job.sourceTexts.some((s) => s.text) ? (
        <>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm trong chữ của file…" className={cn(FIELD, 'pl-9')} />
          </label>
          <div ref={box} className="max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-secondary/20 p-3 font-mono text-[12px] leading-relaxed">
            {job.sourceTexts.map((s) => (
              <div key={s.name} className="mb-4">
                <p className="mb-1 font-sans text-xs font-bold uppercase text-muted-foreground">{s.name}</p>
                {s.text ? (
                  s.text.split('\n').map((line, i) => {
                    const hit = needle.length >= 4 && (foldAccents(line).replace(/\s*[|/]\s*/g, ' ').includes(needle) || (digits.length >= 6 && line.replace(/\D/g, '').includes(digits)))
                    return (
                      <p key={i} data-hit={hit ? 'yes' : undefined} className={cn('whitespace-pre-wrap', hit && 'rounded bg-yellow-200 text-foreground')}>
                        {line || ' '}
                      </p>
                    )
                  })
                ) : (
                  <p className="font-sans text-xs text-muted-foreground">Ảnh hoặc PDF scan: mở file gốc để đối chiếu bằng mắt.</p>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">File là ảnh: bấm tên file để mở và đối chiếu bằng mắt.</p>
      )}
    </div>
  )
}

/**
 * Ảnh tour ngay ở màn hình duyệt (owner 14/12/2026): file nhà cung cấp không
 * kèm ảnh, nhân viên chọn 6–10 ảnh từ Thư viện (hoặc tải lên) trước khi
 * nhập. Thiếu ảnh chỉ nhắc, không chặn. Lưu bằng nút "Lưu & tính lại".
 */
function TourPhotos({ images, locked, dirty, onChange }: { images: GroupTourImage[]; locked: boolean; dirty: boolean; onChange: (images: GroupTourImage[]) => void }) {
  return (
    <div className="space-y-2 rounded-xl border border-border p-4" data-testid="tour-photos">
      <p className="text-sm font-bold">Ảnh tour</p>
      {locked ? (
        <p className="text-xs text-muted-foreground">{images.length ? `${images.length} ảnh đã chọn.` : 'Chưa có ảnh.'} Tour đã nhập: thêm hoặc đổi ảnh trong trang sửa tour.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">File nhà cung cấp không kèm ảnh: chọn 6–10 ảnh đẹp từ Thư viện ảnh hoặc tải ảnh mới lên. Ảnh đầu tiên là ảnh bìa. Chọn xong bấm “Lưu &amp; tính lại”, ảnh sẽ đi theo tour khi nhập.</p>
          <GalleryEditor images={images} onChange={onChange} />
          {dirty && <p className="text-xs font-semibold text-amber-800">Có thay đổi chưa lưu: bấm “Lưu &amp; tính lại”.</p>}
        </>
      )}
    </div>
  )
}

function TourCard({ tour, existingOptions, onFind, decision, photos }: { tour: ReviewTour; existingOptions: Props['existingOptions']; onFind: (q: string) => void; decision?: React.ReactNode; photos?: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const source = tour.source
  const draft = tour.draft
  const name = String(tour.raw.name ?? source?.name ?? 'Tour')
  const today = todayInVietnam()
  const sellByDate = new Map((draft?.departures ?? []).map((d) => [d.departureDate, d]))
  return (
    <Section title={`Tour ${tour.index + 1}: ${name}`}>
      {!draft && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Tour này chưa đúng khuôn nên sẽ không được nhập (xem cờ đỏ). Sửa bằng JSON bên dưới rồi tính lại.</p>}
      {decision}
      {photos}
      {source && (
        <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          <div><dt className="inline text-muted-foreground">Loại: </dt><dd className="inline font-semibold">{source.market === 'DOMESTIC' ? 'Trong nước' : 'Quốc tế'} · {source.durationDays}N{source.durationNights}Đ</dd></div>
          <div><dt className="inline text-muted-foreground">Khởi hành từ: </dt><dd className="inline">{source.departureCities.join(', ') || '—'}</dd></div>
          <div><dt className="inline text-muted-foreground">Hành trình: </dt><dd className="inline">{source.route || '—'}</dd></div>
          <div><dt className="inline text-muted-foreground">Phương tiện: </dt><dd className="inline">{[transportLabels(source.transportModes).join(', '), source.carrier, source.transportNote].filter(Boolean).join(' · ') || '—'}</dd></div>
          <div><dt className="inline text-muted-foreground">Khách sạn: </dt><dd className="inline">{source.hotelStarsMin ? `${source.hotelStarsMin}${source.hotelStarsMax && source.hotelStarsMax !== source.hotelStarsMin ? `–${source.hotelStarsMax}` : ''} sao` : ''} {source.hotelNote ?? ''}</dd></div>
          <div><dt className="inline text-muted-foreground">Loại giá trong file: </dt><dd className="inline font-semibold">{source.priceKind === 'PARTNER' ? 'Giá đối tác' : 'Giá khách lẻ'}</dd></div>
          <div className="sm:col-span-2"><dt className="inline text-muted-foreground">Tóm tắt: </dt><dd className="inline">{source.summary}</dd></div>
        </dl>
      )}

      {draft && <CompletenessList items={tourCompleteness(draft, today)} note="Ảnh không lấy từ file nhà cung cấp: sau khi nhập, mở tour và chọn 6–10 ảnh từ Thư viện ảnh." />}

      {source && source.departures.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Ngày đi</th>
                <th className="py-2 pr-3">Giá file</th>
                <th className="py-2 pr-3">Giá bán (web)</th>
                <th className="py-2 pr-3">Trẻ em / em bé</th>
                <th className="py-2">Câu trích từ file</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {source.departures.map((d) => {
                const sell = sellByDate.get(d.departureDate)
                return (
                  <tr key={d.departureDate} className="align-top">
                    <td className={cn('whitespace-nowrap py-2 pr-3 font-semibold', !sell && draft && 'text-muted-foreground line-through')}>
                      {dmy(d.departureDate)}
                      {sell?.returnDate && <span className="block text-[11px] font-normal text-muted-foreground">về {dmy(sell.returnDate)}</span>}
                      {d.yearAssumed && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] text-amber-900">năm tự chọn</span>}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3">{money(d.priceAdult)}</td>
                    <td className="whitespace-nowrap py-2 pr-3 font-semibold text-foreground">{money(sell?.priceAdult)}</td>
                    <td className="py-2 pr-3 text-xs">
                      {sell
                        ? [sell.priceChild != null ? `TE ${money(sell.priceChild)}` : sell.priceChildNote, sell.priceInfant != null ? `EB ${money(sell.priceInfant)}` : sell.priceInfantNote].filter(Boolean).join(' / ') || '—'
                        : [d.priceChildNote ?? money(d.priceChild), d.priceInfantNote ?? (d.priceInfant !== null ? money(d.priceInfant) : '')].filter((x) => x && x !== '—').join(' / ') || '—'}
                    </td>
                    <td className="py-2 text-xs text-muted-foreground">
                      <button type="button" onClick={() => onFind(d.priceQuote || d.dateQuote)} className="text-left hover:text-mv-journey-blue hover:underline">
                        “{!d.priceQuote || d.priceQuote === d.dateQuote ? d.dateQuote : d.priceQuote.includes(d.dateQuote) ? d.priceQuote : `${d.dateQuote} … ${d.priceQuote}`}”
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {source?.recurrence && (
        <p className="rounded-lg bg-secondary/50 p-3 text-sm">
          <b>Lịch lặp:</b> {source.recurrence.pattern === 'DAILY' ? 'hàng ngày' : `hàng tuần ${source.recurrence.weekdays.map((w) => WEEKDAYS[w] ?? w).join(', ')}`} · giá file {money(source.recurrence.priceAdult)} → giá bán {money(draft?.recurrence?.priceAdult)}{' '}
          <button type="button" onClick={() => onFind(source.recurrence?.priceQuote || source.recurrence?.quote || '')} className="text-xs text-muted-foreground hover:underline">
            “{source.recurrence.quote}”
          </button>
        </p>
      )}
      {source && source.priceOptions.length > 0 && (
        <ul className="space-y-1 text-sm">
          {source.priceOptions.map((o, i) => (
            <li key={i}>
              <b>{o.label}:</b> giá file {money(o.priceAdult)} → giá bán {money(draft?.priceOptions[i]?.priceAdult)}{' '}
              {o.priceQuote && (
                <button type="button" onClick={() => onFind(o.priceQuote ?? '')} className="text-xs text-muted-foreground hover:underline">
                  “{o.priceQuote}”
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {source?.pickups && <TourPickups source={source} sellPrice={draft?.departures.find((d) => d.priceAdult)?.priceAdult ?? draft?.recurrence?.priceAdult ?? draft?.priceOptions[0]?.priceAdult} onFind={onFind} />}

      {source && (
        <details className="rounded-lg border border-border p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Lịch trình {source.itinerary.length} ngày, điểm nổi bật, bao gồm / không bao gồm</summary>
          <div className="mt-3 space-y-3">
            {source.highlights.length > 0 && (
              <ul className="list-disc pl-5">
                {source.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
            {source.itinerary.map((day) => (
              <div key={day.day}>
                <p className="font-semibold">
                  Ngày {day.day}: {day.title} {day.meals && <span className="font-normal text-muted-foreground">({day.meals})</span>}
                </p>
                <p className="whitespace-pre-line text-muted-foreground">{day.description}</p>
              </div>
            ))}
            {(['includes', 'excludes', 'childPolicy', 'notes', 'cancellationPolicy'] as const).map((key) =>
              source[key].length ? (
                <div key={key}>
                  <p className="font-semibold">{{ includes: 'Giá bao gồm', excludes: 'Không bao gồm', childPolicy: 'Trẻ em', notes: 'Lưu ý', cancellationPolicy: 'Hủy tour' }[key]}</p>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {source[key].map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
          </div>
        </details>
      )}

      <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">So với tour đang có:</span>
          <select
            className={cn(FIELD, 'w-auto max-w-full')}
            value={tour.compareWith?.id ?? ''}
            onChange={(e) => {
              const next = new URLSearchParams(params.toString())
              next.set(`so-voi-${tour.index}`, e.target.value)
              router.replace(`${pathname}?${next.toString()}`, { scroll: false })
            }}
          >
            <option value="">— Không so sánh —</option>
            {existingOptions
              .filter((o) => !source || o.market === source.market)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
          </select>
        </div>
        {tour.comparison && (
          <>
            <p className="text-xs text-muted-foreground">
              Khớp {Math.round(tour.comparison.score * 100)}% · ngày khởi hành khớp {tour.comparison.dates.matched}/{tour.comparison.dates.expected} · giá khớp {tour.comparison.prices.matched}/{tour.comparison.prices.compared}
            </p>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-border">
                {tour.comparison.rows.map((r) => (
                  <tr key={r.field} className={r.ok ? '' : 'bg-red-50'}>
                    <td className="py-1.5 pr-2 font-semibold">{r.ok ? '✓' : '✗'} {r.field}</td>
                    <td className="py-1.5 pr-2 text-muted-foreground">Đang có: {r.expected}</td>
                    <td className="py-1.5">AI: {r.got}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </Section>
  )
}

/** Action result; a "needs confirm" answer gets its own yes/no instead of a red error. */
function ResultBox({ result, pending, onConfirm }: { result: AiImportActionResult; pending: boolean; onConfirm: () => void }) {
  if (result.needsConfirm) {
    return (
      <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" role="alertdialog" aria-label="Xác nhận đọc lại">
        <p>{result.message}</p>
        <MVButton size="sm" variant="outline" loading={pending} onClick={onConfirm}>
          <RotateCcw /> Đồng ý đọc lại
        </MVButton>
      </div>
    )
  }
  return <p className={cn('rounded-lg p-3 text-sm', result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>{result.message}</p>
}

/** "Nhật ký các bước" (ai_import_events): upload, AI read, checks, each decision, publish, post-import check. */
function EventLog({ events, names, itemWord = 'tour' }: { events: AiImportEvent[]; names: Record<string, string>; itemWord?: string }) {
  return (
    <Section title="Nhật ký các bước">
      <ol className="space-y-1.5 text-sm">
        {events.map((e) => (
          <li key={e.id} className="flex flex-wrap gap-x-2">
            <span className="w-32 shrink-0 text-xs tabular-nums text-muted-foreground">{vnTime(e.createdAt)}</span>
            <span className={cn('font-semibold', OUTCOME_STYLE[e.outcome])}>
              {AI_EVENT_STEP_LABEL[e.step]}
              {e.itemIndex !== null && ` · ${itemWord} ${e.itemIndex + 1}`}
              {e.outcome === 'failed' ? ' (lỗi)' : e.outcome === 'warning' ? ' (cần xem)' : ''}
            </span>
            <span className="text-muted-foreground">{describeEvent(e)}</span>
            <span className="text-xs text-muted-foreground">{e.actorId ? `— ${names[e.actorId] ?? 'nhân viên'}` : '— hệ thống'}</span>
          </li>
        ))}
      </ol>
    </Section>
  )
}

const vnTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

export function AiImportReview({ job, tours, existingOptions, canApprove, canRun, isOwnJob, canRetryNow, pausedReason, pipeline, r2Ready, canPublishNow, canSelfApprove, events, names, hotel, program, pickupAreas }: Props) {
  const isHotel = job.productType === 'hotel'
  const isTour = job.productType === 'group_tour'
  const hasDraft = Boolean(job.extraction || job.hotelExtraction || job.programExtraction || job.studentExtraction)
  const itemWord = isHotel ? 'khách sạn' : isTour ? 'tour' : 'chương trình'
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [pending, startTransition] = useTransition()
  const [actionResult, setActionResult] = useState<{ res: AiImportActionResult; runKey: string } | null>(null)
  // A result belongs to the AI run it was given for. Once a new run starts or
  // ends (attempts / error change), an old "Đã gửi AI đọc lại" must not sit
  // next to the new error, so it is dropped.
  const runKey = `${job.attempts}|${job.error ?? ''}`
  const result = actionResult && actionResult.runKey === runKey ? actionResult.res : null
  const flags = useMemo(() => job.checks?.flags ?? [], [job.checks])
  const counts = countFlags(flags)
  const [acked, setAcked] = useState<Set<string>>(() => new Set(job.options.acknowledged))
  const markup = job.options.markup
  const [markupMode, setMarkupMode] = useState<'none' | 'fixed' | 'da_nang'>(markup.mode === 'fixed' ? 'fixed' : markup.mode === 'by_days' ? 'da_nang' : 'none')
  const [markupAmount, setMarkupAmount] = useState(markup.mode === 'fixed' ? String(markup.amount) : '')
  const [hiddenNames, setHiddenNames] = useState(job.options.hiddenNames.join(', '))
  const [json, setJson] = useState('')
  const [form, setForm] = useState<AiExtraction | null>(job.reviewedExtraction ?? job.extraction)
  const [formDirty, setFormDirty] = useState(false)
  const [rejectNote, setRejectNote] = useState('')
  const editable = canApprove && job.status === 'ready'
  const mustTick = flags.filter(isTickable)
  const savedAcks = new Set(job.options.acknowledged)
  const unsaved = mustTick.some((f) => acked.has(flagKey(f)) !== savedAcks.has(flagKey(f)))
  const open = mustTick.filter((f) => !savedAcks.has(flagKey(f))).length
  const busy = job.status === 'queued' || job.status === 'processing'
  const decided = tours.filter((t) => t.item).length
  const rights: DecisionRights = { editable, r2Ready, canPublishNow, blockedSelf: isOwnJob && !canSelfApprove, unsaved: unsaved || formDirty }

  function run(action: () => Promise<AiImportActionResult>) {
    setActionResult(null)
    startTransition(async () => {
      const res = await action()
      setActionResult({ res, runKey })
      if (res.ok) router.refresh()
    })
  }
  const save = () =>
    run(async () => {
      const res = await saveReviewAction(job.id, {
        markupMode,
        markupAmount: Number(markupAmount.replace(/\D/g, '')) || 0,
        hiddenNames,
        acknowledged: [...acked],
        // The form wins; the JSON box stays for rare fields the form does not show.
        extractionJson: formDirty && form ? JSON.stringify(form) : json,
      })
      if (res.ok) setFormDirty(false)
      return res
    })
  const toggle = (key: string) =>
    setAcked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <div className="max-w-7xl space-y-6">
      {busy && <AutoRefresh seconds={5} />}
      <div className="space-y-2">
        <Link href="/admin/nhap-ai" className="inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue hover:underline">
          <ArrowLeft className="size-4" /> Danh sách nhập bằng AI
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold text-foreground">{isTour ? 'Bản nháp AI' : `Bản nháp AI: ${AI_PRODUCT_LABEL[job.productType]}`}</h1>
          <JobStatusBadge status={job.status} error={job.errorInfo} />
        </div>
        <p className="text-xs text-muted-foreground">
          {job.model && `Mô hình ${job.model} · `}
          {job.inputTokens + job.outputTokens > 0 && `${job.inputTokens.toLocaleString('vi-VN')} token vào, ${job.outputTokens.toLocaleString('vi-VN')} token ra · `}
          {job.costUsd > 0 && `${job.costUsd.toFixed(3)} USD · `}
          {job.attempts > 1 && `${job.attempts} lần đọc`}
        </p>
      </div>

      {pipeline && <PipelineCard view={pipeline} className="max-w-3xl" />}

      {isTour && job.status === 'ready' && canApprove && readBeforeRules(job.finishedAt) && (
        <div className="max-w-3xl space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p>
            <b>Bản nháp này đọc theo quy tắc cũ.</b> AI đọc lúc {vnTime(job.finishedAt)}, trước khi quy tắc mới có hiệu lực ({vnTime(GROUP_TOUR_RULES_UPDATED_AT)}):{' '}
            {GROUP_TOUR_RULES_SUMMARY}. Nên cho AI đọc lại trước khi duyệt
            {job.costUsd > 0 && job.attempts > 0 ? `, tốn khoảng ${(job.costUsd / job.attempts).toFixed(3)} USD` : ''}. Bản nháp hiện tại sẽ được thay bằng kết quả mới.
          </p>
          {canRetryNow ? (
            <MVButton size="sm" loading={pending} onClick={() => run(() => rerunJobAction(job.id, { confirmCost: true }))}>
              <RotateCcw /> Chạy lại theo quy tắc mới
            </MVButton>
          ) : (
            <p className="text-xs font-semibold">Tạm chưa chạy lại được: {pausedReason}</p>
          )}
        </div>
      )}

      {busy && (
        <p className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          <Sparkles className="size-5" /> AI đang đọc {isHotel && job.options.websiteUrl ? 'file và trang web khách sạn' : 'file'}. Thường mất 1–3 phút, trang tự cập nhật.
        </p>
      )}
      {job.status === 'failed' && (
        <div
          className={cn(
            'space-y-3 rounded-xl border p-4 text-sm',
            job.errorInfo?.category === 'config' || job.errorInfo?.category === 'provider' ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-red-200 bg-red-50 text-red-800',
          )}
        >
          <p>
            <b>{job.errorInfo ? aiErrorLabel(job.errorInfo) : 'Lỗi'}:</b>{' '}
            {job.errorInfo?.category === 'config' && !canApprove ? 'Hệ thống đọc bằng AI chưa sẵn sàng.' : job.error || 'Không rõ'}
          </p>
          {job.errorInfo && <p>{aiErrorHint(job.errorInfo, canApprove)}</p>}
          {canApprove && job.errorInfo && <p className="text-xs opacity-70">Mã lỗi: {job.errorInfo.category}/{job.errorInfo.code}</p>}
          {(canApprove || (canRun && isOwnJob)) &&
            (canRetryNow ? (
              <MVButton size="sm" variant="outline" loading={pending} onClick={() => run(() => rerunJobAction(job.id))}>
                <RotateCcw /> Chạy lại
              </MVButton>
            ) : (
              <p className="text-xs font-semibold">Tạm chưa chạy lại được: {pausedReason}</p>
            ))}
          {result && !hasDraft && <ResultBox result={result} pending={pending} onConfirm={() => run(() => rerunJobAction(job.id, { confirmCost: true }))} />}
        </div>
      )}
      {job.status === 'imported' && isHotel && (
        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-5" /> Đã xong việc nhập. Mở khách sạn để chọn ảnh, đọc lại phần AI viết rồi bấm Đăng.
          </p>
          <ul className="list-disc pl-6">
            {job.importedTourIds.map((hid) => (
              <li key={hid}>
                <Link href={`/admin/showroom/${hid}`} className="font-semibold underline">
                  Mở khách sạn {hid.slice(0, 8)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {job.status === 'imported' && isTour && (
        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-5" /> Đã xong việc nhập. Tour nhập nháp: mở để thêm ảnh, xem lại rồi bấm Đăng. Kết quả từng tour ở khung “Quyết định tour”.
          </p>
          <ul className="list-disc pl-6">
            {job.importedTourIds.map((tid) => (
              <li key={tid}>
                <Link href={`/admin/tour-ghep/${tid}`} className="font-semibold underline">
                  Mở tour nháp {tid.slice(0, 8)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {job.status === 'rejected' && (
        <p className="rounded-xl border border-border bg-secondary/50 p-4 text-sm">
          Đã từ chối{job.reviewNote ? `: ${job.reviewNote}` : '.'} Không có {itemWord} nào được ghi.
        </p>
      )}

      {isHotel && job.hotelExtraction && hotel && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <HotelImportReview job={job} {...hotel} pending={pending} run={run} onFind={setQuery} />
            {result && <ResultBox result={result} pending={pending} onConfirm={() => run(() => rerunJobAction(job.id, { confirmCost: true }))} />}
            {events.length > 0 && <EventLog events={events} names={names} itemWord="khách sạn" />}
          </div>
          <SourcePanel job={job} query={query} setQuery={setQuery} />
        </div>
      )}
      {program && (job.programExtraction || job.studentExtraction) && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            {/* A new reading replaces the draft: the form starts again from it. */}
            <ProgramImportReview key={`${job.id}:${job.attempts}`} job={job} {...program} pending={pending} run={run} onRerun={() => run(() => rerunJobAction(job.id))}>
              {result && <ResultBox result={result} pending={pending} onConfirm={() => run(() => rerunJobAction(job.id, { confirmCost: true }))} />}
            </ProgramImportReview>
            {events.length > 0 && <EventLog events={events} names={names} itemWord={itemWord} />}
          </div>
          <SourcePanel job={job} query={query} setQuery={setQuery} />
        </div>
      )}
      {isTour && job.extraction && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <Section title={`Cờ kiểm tra: ${counts.red} đỏ · ${counts.yellow} vàng · ${counts.info} thông tin`}>
              <p className="text-sm text-muted-foreground">
                <b>Phải sửa</b>: lộ thông tin nhà cung cấp hoặc chữ nội bộ, không bỏ qua được. <b>Có thể sai</b>: giá/ngày chưa khớp file, đánh dấu sau khi so với file gốc thì nhập nháp được, muốn đăng ngay phải sửa. <b>Thiếu trong file</b>: không cần đánh dấu. Vàng: cần người đối chiếu. Đánh dấu xong bấm <b>Lưu &amp; tính lại</b>.
              </p>
              {flags.length === 0 && <p className="text-sm text-emerald-700">Không có cờ nào.</p>}
              <ul className="space-y-2">
                {flags.map((f) => {
                  const key = flagKey(f)
                  return (
                    <li key={key} className={cn('flex items-start gap-3 rounded-lg border p-2.5 text-sm', LEVEL_STYLE[f.level])}>
                      {isTickable(f) ? (
                        <input type="checkbox" className="mt-1 size-4" disabled={!editable} checked={acked.has(key)} onChange={() => toggle(key)} aria-label="Đã đối chiếu" />
                      ) : (
                        <span className="mt-0.5 w-4 text-center text-xs">{flagKind(f) === 'leak' ? '⛔' : flagKind(f) === 'missing' ? '○' : 'ⓘ'}</span>
                      )}
                      <span>
                        {KIND_BADGE[flagKind(f)] && <span className={cn('mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', KIND_BADGE[flagKind(f)]!.className)}>{KIND_BADGE[flagKind(f)]!.label}</span>}
                        {f.tour !== null && <b>Tour {f.tour + 1} · </b>}
                        <b>{f.field}:</b> {f.message}
                      </span>
                    </li>
                  )
                })}
              </ul>
              {editable && mustTick.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <button type="button" className="font-semibold text-mv-journey-blue hover:underline" onClick={() => setAcked(new Set([...acked, ...flags.filter((f) => f.level === 'yellow' && isTickable(f)).map(flagKey)]))}>
                    Đánh dấu tất cả cờ vàng đã đối chiếu
                  </button>
                </div>
              )}
            </Section>

            {tours.map((t) => (
              <TourCard
                key={t.index}
                tour={t}
                existingOptions={existingOptions}
                onFind={setQuery}
                decision={
                  <TourDecision
                    index={t.index}
                    name={String(t.raw.name ?? t.source?.name ?? 'Tour')}
                    gate={t.gate}
                    item={t.item}
                    rights={rights}
                    pending={pending}
                    onImport={(mode) => run(() => importTourAction(job.id, t.index, mode))}
                    onReject={(note) => run(() => rejectTourAction(job.id, t.index, note))}
                  />
                }
                photos={
                  form?.tours[t.index] ? (
                    <TourPhotos
                      images={form.tours[t.index].gallery ?? []}
                      locked={!editable || t.item?.status === 'imported' || t.item?.status === 'importing'}
                      dirty={formDirty}
                      onChange={(gallery) => {
                        setForm(updateTour(form, t.index, { gallery }))
                        setFormDirty(true)
                      }}
                    />
                  ) : null
                }
              />
            ))}

            {editable && (
              <Section title="Duyệt">
                <div className="grid gap-4 md:grid-cols-3">
                  <label className="space-y-1 text-sm">
                    <span className="font-semibold">Giá trong file</span>
                    <select className={FIELD} value={markupMode} onChange={(e) => setMarkupMode(e.target.value as typeof markupMode)}>
                      <option value="none">Là giá bán (giữ nguyên)</option>
                      <option value="fixed">Giá đối tác: cộng số tiền cố định</option>
                      <option value="da_nang">Giá đối tác Đà Nẵng (+150k … +550k)</option>
                    </select>
                  </label>
                  {markupMode === 'fixed' && (
                    <label className="space-y-1 text-sm">
                      <span className="font-semibold">Cộng thêm mỗi giá (đ)</span>
                      <input className={FIELD} inputMode="numeric" value={markupAmount} onChange={(e) => setMarkupAmount(e.target.value)} />
                    </label>
                  )}
                  <label className="space-y-1 text-sm md:col-span-1">
                    <span className="font-semibold">Tên cần ẩn</span>
                    <input className={FIELD} value={hiddenNames} onChange={(e) => setHiddenNames(e.target.value)} />
                  </label>
                </div>
                {form && (
                  <details className="min-w-0 rounded-lg border border-border p-3 text-sm" open={formDirty || undefined}>
                    <summary className="cursor-pointer font-semibold">
                      Sửa bản nháp: tên, giá, ngày, chữ hiện trên web{formDirty ? ' (có thay đổi chưa lưu)' : ''}
                    </summary>
                    <p className="mt-2 text-xs text-muted-foreground">Sửa chỗ máy báo (ví dụ xóa số điện thoại nhà cung cấp, chỉnh giá cho đúng file) rồi bấm Lưu &amp; tính lại: máy kiểm tra lại toàn bộ.</p>
                    <div className="mt-3">
                      <ExtractionForm
                        value={form}
                        pickupAreas={pickupAreas}
                        lockedIndexes={tours.filter((t) => t.item && (t.item.status === 'imported' || t.item.status === 'importing')).map((t) => t.index)}
                        onChange={(next) => {
                          setForm(next)
                          setFormDirty(true)
                        }}
                      />
                    </div>
                  </details>
                )}
                <details className="text-sm">
                  <summary className="cursor-pointer font-semibold">Sửa trực tiếp dữ liệu AI (JSON, cho người quen)</summary>
                  <p className="mt-2 text-xs text-muted-foreground">Sửa giá, ngày… trong bản này rồi bấm Lưu &amp; tính lại: máy kiểm tra lại toàn bộ. Để trống là giữ nguyên. Sửa chi tiết khác (ảnh, lời văn) làm sau trong trang tour nháp.</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className="text-xs font-semibold text-mv-journey-blue hover:underline" onClick={() => setJson(JSON.stringify(job.reviewedExtraction ?? job.extraction, null, 2))}>
                      Nạp bản hiện tại để sửa
                    </button>
                  </div>
                  <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={json ? 18 : 3} className={cn(FIELD, 'mt-2 font-mono text-[12px]')} />
                </details>
                <div className="flex flex-wrap items-center gap-3">
                  <MVButton variant="outline" size="sm" loading={pending} onClick={save}>
                    <ShieldCheck /> Lưu &amp; tính lại
                  </MVButton>
                  {(open > 0 || unsaved || formDirty) && <span className="text-xs text-muted-foreground">{unsaved || formDirty ? 'Bấm "Lưu & tính lại" để lưu thay đổi.' : `Còn ${open} cờ chưa đánh dấu.`}</span>}
                  <span className="text-xs text-muted-foreground">Nhập hoặc từ chối ở khung “Quyết định tour” của từng tour phía trên{decided ? ` (đã quyết định ${decided}/${tours.length})` : ''}.</span>
                </div>
                <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
                  <label className="min-w-64 flex-1 space-y-1 text-sm">
                    <span className="font-semibold">{decided ? 'Từ chối các tour còn lại: lý do (bắt buộc)' : 'Từ chối cả file: lý do (bắt buộc)'}</span>
                    <input className={FIELD} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
                  </label>
                  <MVButton variant="danger" size="sm" loading={pending} disabled={rejectNote.trim().length < REASON_MIN} onClick={() => run(() => rejectJobAction(job.id, rejectNote))}>
                    <XCircle /> {decided ? 'Từ chối các tour còn lại' : 'Từ chối cả file'}
                  </MVButton>
                  {canRetryNow && decided === 0 && (
                    <MVButton variant="outline" size="sm" loading={pending} onClick={() => run(() => rerunJobAction(job.id))}>
                      <RotateCcw /> Cho AI đọc lại
                    </MVButton>
                  )}
                </div>
              </Section>
            )}
            {result && <ResultBox result={result} pending={pending} onConfirm={() => run(() => rerunJobAction(job.id, { confirmCost: true }))} />}
            {events.length > 0 && <EventLog events={events} names={names} />}
          </div>
          <SourcePanel job={job} query={query} setQuery={setQuery} />
        </div>
      )}
      {!hasDraft && job.sourceFiles.length > 0 && !busy && <SourcePanel job={job} query={query} setQuery={setQuery} />}
    </div>
  )
}
