'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, FileText, Loader2, Mail, MessageCircle, Send, XCircle } from 'lucide-react'
import { dismissAction, markSentAction, readNeedAction, suggestAction } from '@/app/admin/ai-hub/ban-hang/actions'
import type { LeadForReply, SalesRequest } from '@/app/admin/ai-hub/ban-hang/load'
import { NeedForm, NeedSummary } from '@/components/admin/sales-assistant/need-form'
import { FLIGHT_BOOKING_SITE } from '@/lib/flight/flight-service-content'
import { formatDate, formatVnd } from '@/lib/group-tours/derive'
import { suggestsPrivateTour } from '@/lib/sales-assistant/catalog'
import { assembleMessage, checkMessage, isBlocked } from '@/lib/sales-assistant/message'
import { CHANNEL_LABEL, CHANNELS, KIND_LABEL, offerOf, type Channel, type Need, type Option, type Suggestion } from '@/lib/sales-assistant/model'
import { cn } from '@/lib/utils'

type Props = {
  opened: SalesRequest | null
  lead: LeadForReply | null
  stopped: string | null
  /** Prices or dates that changed since this draft was made. */
  changed: string[]
  bannedPhrases: string[]
  canEditWriting: boolean
}

const AGO: [number, string][] = [
  [0, 'Vừa xong'],
  [15, '15 phút trước'],
  [60, '1 giờ trước'],
  [180, '3 giờ trước'],
  [720, 'Nửa ngày trước'],
  [1440, 'Hôm qua'],
]
const card = 'min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-mv-journey-blue px-4 text-sm font-semibold text-white disabled:opacity-50'
const quiet = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground hover:bg-secondary disabled:opacity-50'

function OptionCard({ o, locked, onToggle, onDate }: { o: Option; locked: boolean; onToggle: () => void; onDate: (id: string) => void }) {
  const offer = offerOf(o)
  const seats = o.kind === 'group_tour' && offer?.date ? 'Chưa có số chỗ, cần kiểm tra trước khi hẹn khách' : ''
  return (
    <li className={cn('rounded-xl border p-4', o.selected ? 'border-mv-journey-blue ring-1 ring-mv-journey-blue' : 'border-border')}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={o.selected} disabled={locked} onChange={onToggle} className="mt-1 size-4 shrink-0" />
        <span className="flex min-w-0 grow flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <span className="font-semibold text-foreground">
            {o.name}
            {o.duration && !o.name.includes(o.duration) && <span className="font-normal text-muted-foreground"> · {o.duration}</span>}
          </span>
          <span className="font-semibold whitespace-nowrap text-foreground">{offer?.from ? `${formatVnd(offer.from)}/người lớn` : 'Báo giá theo ngày'}</span>
        </span>
      </label>
      <div className="mt-2 space-y-2 pl-7 text-sm">
        {o.reason && <p className="text-foreground/85">{o.reason}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {o.offers.some((x) => x.date) && (
            <select aria-label={`Ngày đi của ${o.name}`} value={o.offerId ?? ''} disabled={locked} onChange={(e) => onDate(e.target.value)} className="rounded-lg border border-border bg-white px-2 py-1.5 text-sm">
              {o.offers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.date ? `${formatDate(x.date).weekday} ${formatDate(x.date).dmy}` : 'Ngày linh hoạt'}
                </option>
              ))}
            </select>
          )}
          <span className="text-muted-foreground">
            {KIND_LABEL[o.kind]}
            {o.from && ` · từ ${o.from}`}
          </span>
          <a href={o.path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-mv-journey-blue hover:underline">
            Xem trên web <ExternalLink className="size-3.5" aria-hidden />
          </a>
          {o.pdfPath && (
            <a href={o.pdfPath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-mv-journey-blue hover:underline">
              PDF <FileText className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
        {[...o.mismatches, offer?.note, seats].filter(Boolean).length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {[...o.mismatches, offer?.note, seats].filter(Boolean).map((t) => (
              <li key={t} className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

export function QuickReply({ opened, lead, stopped, changed, bannedPhrases, canEditWriting }: Props) {
  const router = useRouter()
  const [text, setText] = useState(opened?.customerText ?? lead?.question ?? '')
  const [channel, setChannel] = useState<Channel>(opened?.channel ?? lead?.channel ?? 'zalo')
  const [minutesAgo, setMinutesAgo] = useState(0)
  const [id, setId] = useState(opened?.id ?? '')
  const [need, setNeed] = useState<Need | null>(opened?.need ?? null)
  const [suggestion, setSuggestion] = useState<Suggestion | null>(opened?.suggestion ?? null)
  const draft = useMemo(() => (suggestion ? assembleMessage(suggestion) : ''), [suggestion])
  /** null = the draft as assembled; typing makes it the person's own text. */
  const [typed, setTyped] = useState<string | null>(opened?.finalMessage || null)
  const [editingNeed, setEditingNeed] = useState(false)
  const [stale, setStale] = useState(changed)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [sent, setSent] = useState(Boolean(opened?.sentAt))
  const [sentChannel, setSentChannel] = useState<string>(channel === 'web' ? (lead?.zalo ? 'zalo' : 'phone') : channel)
  const [step, setStep] = useState<'' | 'reading' | 'searching' | 'saving'>('')
  const [, start] = useTransition()
  const busy = step !== ''
  const readOnly = Boolean(opened && !opened.mine)
  const locked = sent || readOnly
  const message = typed ?? draft
  const issues = useMemo(() => (suggestion && need ? checkMessage(message, suggestion.options, need, bannedPhrases) : []), [message, suggestion, need, bannedPhrases])
  const blocked = isBlocked(issues) || stale.length > 0 || !message.trim() || !suggestion
  const picked = suggestion?.options.some((o) => o.selected) ?? false

  const search = async (requestId: string, wanted: Need) => {
    setStep('searching')
    const r = await suggestAction(requestId, wanted)
    setStep('')
    if (!r.ok) return setNote({ ok: false, text: r.message })
    setNeed(r.need)
    setSuggestion(r.suggestion)
    setTyped(null)
    setStale([])
    setEditingNeed(false)
    if (r.notice) setNote({ ok: false, text: r.notice })
    router.refresh()
  }

  const run = () =>
    start(async () => {
      setNote(null)
      setStep('reading')
      const r = await readNeedAction({ text, channel, minutesAgo, leadId: lead?.id ?? null })
      if (!r.ok) {
        setStep('')
        return setNote({ ok: false, text: r.message })
      }
      setId(r.id)
      setNeed(r.need)
      setText(r.customerText)
      setSuggestion(null)
      setSent(false)
      if (r.notice) {
        // Nothing understood: searching now would only show random products.
        setStep('')
        setEditingNeed(true)
        return setNote({ ok: false, text: r.notice })
      }
      await search(r.id, r.need)
    })

  const change = (ref: string, patch: Partial<Option>) => {
    setSuggestion((s) => s && { ...s, options: s.options.map((o) => (o.ref === ref ? { ...o, ...patch } : o)) })
    // The list drives the text again; otherwise an old price would stay behind in it.
    if (typed !== null) setNote({ ok: false, text: 'Đã soạn lại tin theo lựa chọn mới, phần anh/chị tự sửa trước đó không còn.' })
    setTyped(null)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setNote({ ok: true, text: 'Đã chép. Dán vào khung chat rồi quay lại bấm "Đã gửi khách".' })
    } catch {
      setNote({ ok: false, text: 'Trình duyệt không cho chép tự động. Bôi đen tin rồi chép bằng tay.' })
    }
  }

  const markSent = () =>
    start(async () => {
      if (!suggestion) return
      setStep('saving')
      const r = await markSentAction({ id, message, channel: sentChannel, edited: message.trim() !== draft.trim(), chosen: suggestion.options.filter((o) => o.selected).map((o) => ({ ref: o.ref, offerId: o.offerId })) })
      setStep('')
      setNote({ ok: r.ok, text: r.ok ? (r.notice ?? 'Đã ghi nhận.') : r.message })
      if (r.ok) {
        setSent(true)
        setTyped(message)
        router.refresh()
      }
    })

  const dismiss = (trial: boolean) =>
    start(async () => {
      setStep('saving')
      const r = await dismissAction(id, trial)
      setStep('')
      if (!r.ok) return setNote({ ok: false, text: r.message })
      router.push('/admin/ai-hub/ban-hang')
      reset()
    })

  const reset = () => {
    setText('')
    setId('')
    setNeed(null)
    setSuggestion(null)
    setTyped(null)
    setSent(false)
    setStale([])
    setNote(null)
    setEditingNeed(false)
  }

  return (
    <div className="space-y-4">
      {stopped && <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800">{stopped}</p>}
      {lead && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground">
          Đang trả lời khách <b>{lead.name}</b> từ mục Yêu cầu tư vấn. Tên và số điện thoại chỉ hiện ở đây, không gửi cho AI.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 space-y-4">
          <section className={card}>
            <h2 className="font-display text-lg font-bold text-foreground">1. Khách nhắn</h2>
            {id ? (
              <p className="mt-3 max-h-60 overflow-y-auto rounded-lg bg-secondary/60 p-3 text-sm leading-relaxed break-words whitespace-pre-line text-foreground">{text}</p>
            ) : (
              <>
                <textarea aria-label="Tin nhắn của khách" value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={5000} placeholder="Dán nguyên tin nhắn Zalo, Facebook, email hoặc ghi lại lời khách nói qua điện thoại" className="mt-3 w-full rounded-lg border border-border bg-white p-3 text-sm leading-relaxed text-foreground" />
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-foreground">
                    Khách hỏi qua
                    <select value={channel} onChange={(e) => { setChannel(e.target.value as Channel); setSentChannel(e.target.value === 'web' ? 'zalo' : e.target.value) }} className="mt-1 w-full rounded-lg border border-border bg-white px-2.5 py-2 text-sm font-normal">
                      {CHANNELS.map((c) => (
                        <option key={c} value={c}>
                          {CHANNEL_LABEL[c]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!lead && (
                    <label className="text-xs font-semibold text-foreground">
                      Khách nhắn lúc
                      <select value={minutesAgo} onChange={(e) => setMinutesAgo(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-border bg-white px-2.5 py-2 text-sm font-normal">
                        {AGO.map(([m, l]) => (
                          <option key={m} value={m}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Số điện thoại, email và số giấy tờ được che trước khi gửi cho AI. Tên người thì nên tự xóa.</p>
              </>
            )}
            <div className="mt-3">
              {id && !busy ? (
                <Link href="/admin/ai-hub/ban-hang" onClick={reset} className={quiet}>
                  Câu hỏi mới
                </Link>
              ) : (
                <button type="button" onClick={run} disabled={busy || Boolean(stopped) || !text.trim()} className={primary}>
                  {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {step === 'reading' ? 'Đang đọc tin…' : step === 'searching' ? 'Đang tìm và soạn…' : step === 'saving' ? 'Đang lưu…' : 'Tìm và soạn trả lời'}
                </button>
              )}
            </div>
          </section>

          {need && (
            <section className={card}>
              <h2 className="mb-2 font-display text-lg font-bold text-foreground">2. AI hiểu là</h2>
              {editingNeed ? (
                <NeedForm need={need} busy={busy} onSubmit={(n) => start(() => search(id, n))} onCancel={suggestion ? () => setEditingNeed(false) : undefined} />
              ) : (
                <>
                  <NeedSummary need={need} />
                  {!locked && (
                    <button type="button" disabled={busy} onClick={() => setEditingNeed(true)} className={cn(quiet, 'mt-3')}>
                      Sửa lại cho đúng
                    </button>
                  )}
                </>
              )}
              {suggestsPrivateTour(need) && (
                <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
                  Khách này hợp với tour đoàn thiết kế riêng hơn là tour ghép. Xem{' '}
                  <Link href="/admin/tour-doan" className="font-semibold underline">
                    chương trình mẫu tour đoàn
                  </Link>
                  .
                </p>
              )}
            </section>
          )}

          {need && need.questions.length > 0 && (
            <section className={card}>
              <h2 className="font-display text-lg font-bold text-foreground">Nên hỏi thêm khách</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-foreground">
                {need.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {note && (
              <p role="status" className={cn('flex gap-2 rounded-xl border p-3 text-sm', note.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900')}>
                {note.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
                {note.text}
              </p>
          )}

          {!suggestion && (
            <section className={cn(card, 'text-sm text-muted-foreground')}>
              {busy ? (
                <p className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> {step === 'reading' ? 'AI đang đọc xem khách cần gì.' : 'Đang tìm trong sản phẩm đang bán và soạn tin.'}
                </p>
              ) : (
                'Sản phẩm phù hợp và tin nhắn soạn sẵn sẽ hiện ở đây. Giá và ngày đi luôn lấy từ web, AI không tự viết giá.'
              )}
            </section>
          )}

          {suggestion && (
            <>
              {stale.length > 0 && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
                  <p className="font-semibold">Web đã đổi từ lúc soạn tin này:</p>
                  <ul className="mt-1 list-disc pl-5">
                    {stale.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  {need && !locked && (
                    <button type="button" disabled={busy} onClick={() => start(() => search(id, need))} className={cn(primary, 'mt-3')}>
                      Tìm lại
                    </button>
                  )}
                </div>
              )}

              <section className={card}>
                <h2 className="font-display text-lg font-bold text-foreground">3. Sản phẩm phù hợp</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {need?.flightOnly ? (
                    <>
                      Khách chỉ hỏi vé máy bay. Tra chuyến và giá ở{' '}
                      <a href={FLIGHT_BOOKING_SITE} target="_blank" rel="noreferrer" className="font-semibold text-mv-journey-blue hover:underline">
                        minhvietbooking.com
                      </a>{' '}
                      rồi điền vào tin bên dưới.
                    </>
                  ) : suggestion.options.length === 0 ? (
                    'Chưa có sản phẩm nào đang bán hợp với khách, nên tin không giới thiệu tour hay khách sạn nào. Nhờ điều hành xem và báo giá riêng nếu khách vẫn muốn đi.'
                  ) : suggestion.nothingFits ? (
                    'Chưa có sản phẩm đúng nơi khách hỏi. Đây là những nơi cùng vùng đang bán.'
                  ) : (
                    'Tích chọn sản phẩm muốn đưa vào tin.'
                  )}
                </p>
                <ul className="mt-3 space-y-3">
                  {suggestion.options
                    .filter((o) => !locked || o.selected)
                    .map((o) => (
                      <OptionCard key={o.ref} o={o} locked={locked} onToggle={() => change(o.ref, { selected: !o.selected })} onDate={(offerId) => change(o.ref, { offerId })} />
                    ))}
                </ul>
              </section>

              <section className={card}>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-foreground">4. Tin gửi khách</h2>
                  {!locked &&
                    (isBlocked(issues) || stale.length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                        <XCircle className="size-3.5" aria-hidden /> Cần sửa trước khi gửi
                      </span>
                    ) : !picked ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Tin không kèm sản phẩm</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                        <CheckCircle2 className="size-3.5" aria-hidden /> Giá và ngày khớp với web
                      </span>
                    ))}
                </div>
                <textarea aria-label="Tin gửi khách" value={message} readOnly={locked} onChange={(e) => setTyped(e.target.value)} rows={Math.min(24, Math.max(10, message.split('\n').length + 3))} maxLength={8000} className="mt-3 field-sizing-content min-h-60 w-full rounded-lg border border-border bg-white p-3 text-sm leading-relaxed text-foreground" />
                {!locked && issues.length > 0 && (
                  <ul className="mt-2 space-y-1 text-sm">
                    {issues.map((i) => (
                      <li key={i.message} className={cn('flex gap-1.5', i.level === 'error' ? 'text-red-700' : 'text-amber-800')}>
                        {i.level === 'error' ? <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
                        {i.message}
                      </li>
                    ))}
                  </ul>
                )}
                {locked ? (
                  <p className="mt-3 text-sm font-semibold text-emerald-800">{sent ? 'Đã gửi khách.' : 'Tin của đồng nghiệp, chỉ xem.'}</p>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={copy} disabled={blocked || busy} className={primary}>
                        <Copy className="size-4" aria-hidden /> Chép tin
                      </button>
                      {lead?.zalo && (
                        <a href={`https://zalo.me/${lead.zalo}`} target="_blank" rel="noreferrer" className={quiet}>
                          <MessageCircle className="size-4" aria-hidden /> Mở Zalo khách
                        </a>
                      )}
                      {(channel === 'email' || lead?.email) && !blocked && (
                        <a href={`mailto:${lead?.email ?? ''}?subject=${encodeURIComponent('Minh Việt Travel gửi thông tin tour')}&body=${encodeURIComponent(message)}`} className={quiet}>
                          <Mail className="size-4" aria-hidden /> Mở email
                        </a>
                      )}
                      {typed !== null && typed !== draft && (
                        <button type="button" onClick={() => setTyped(null)} className={quiet}>
                          Lấy lại bản AI soạn
                        </button>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                      <label className="inline-flex items-center gap-2 text-sm text-foreground">
                        Gửi qua
                        <select value={sentChannel} onChange={(e) => setSentChannel(e.target.value)} className="min-h-11 rounded-lg border border-border bg-white px-2.5 text-sm">
                          {CHANNELS.filter((c) => c !== 'web').map((c) => (
                            <option key={c} value={c}>
                              {CHANNEL_LABEL[c]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="button" onClick={markSent} disabled={blocked || busy} className={quiet}>
                        <Send className="size-4" aria-hidden /> Đã gửi khách
                      </button>
                      <button type="button" onClick={() => dismiss(false)} disabled={busy} className="min-h-11 px-2 text-sm font-semibold text-muted-foreground hover:underline disabled:opacity-50">
                        Bản này không dùng được
                      </button>
                      <button type="button" onClick={() => dismiss(true)} disabled={busy} className="min-h-11 px-2 text-sm font-semibold text-muted-foreground hover:underline disabled:opacity-50">
                        Câu thử, không tính KPI
                      </button>
                    </div>
                  </>
                )}
              </section>
            </>
          )}
          {canEditWriting && (
            <p className="text-xs text-muted-foreground">
              Đổi giọng văn, câu kết hoặc chữ ký ở{' '}
              <Link href="/admin/noi-dung/tro-ly-ban-hang" className="font-semibold text-mv-journey-blue hover:underline">
                Nội dung trang → Trợ lý bán hàng
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
