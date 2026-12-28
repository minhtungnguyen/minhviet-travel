'use client'

import { useState, useTransition, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck, UserPlus } from 'lucide-react'
import { createManualLeadAction, type ManualLeadInput } from '@/app/admin/leads/actions'
import { addChatToLeadAction, readChatAction } from '@/app/admin/leads/chat-actions'
import type { DuplicateHit, LeadAssignee } from '@/app/admin/leads/load'
import { DuplicateList } from '@/components/admin/leads/duplicate-list'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { MANUAL_CHANNELS, normalizePhone, toLocalInput, type ManualChannel, type SalesStage } from '@/lib/leads/admin-leads'
import { ASK_PHONE, canDraftReply, CHAT_MAX, LEAD_SERVICES, REPLY_CUSTOMER, replyDeadline, serviceText } from '@/lib/leads/chat-paste'
import type { ChatRead } from '@/lib/leads/chat-read'
import { normalizePostCode } from '@/lib/share-kit/post-code'
import type { PostRef } from '@/lib/share-kit/post-lookup'
import { CHANNEL_SPECS } from '@/lib/share-kit/share-kit'
import { cn } from '@/lib/utils'

type Props = { canAssign: boolean; assignees: LeadAssignee[]; me: string; canUseAssistant: boolean; stageLabels: Record<SalesStage, string>; /** null: post codes are not on yet, the field stays hidden. */ posts?: PostRef[] | null }
type Filled = 'phone' | 'email' | 'intent' | 'service' | 'need' | 'nextAction' | 'due' | 'postCode'
/** `reading`: about reading the chat, shown beside that button. */
type Note = { ok: boolean; text: string; href?: string; reading?: boolean }

const blank = (me: string) => ({ channel: 'zalo' as ManualChannel, fullName: '', phone: '', email: '', organization: '', intent: 'individual' as ManualLeadInput['intent'], service: '', need: '', chat: '', messagedOn: todayInVietnam(), assignTo: me, postCode: '' })
type Values = ReturnType<typeof blank>

const control = 'w-full rounded-lg border bg-white px-3 py-2.5 text-sm font-normal text-foreground'
const outline = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground hover:bg-secondary disabled:opacity-50'

function Field({ label, hint, className, children }: { label: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1 text-xs font-semibold text-foreground', className)}>
      {label}
      {children}
      {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
    </label>
  )
}

/** The list searches name, phone and the rest, so this finds the customer whatever stage they are in. */
const findHref = (q: string) => `/admin/leads?giai_doan=all&q=${encodeURIComponent(q)}`

/**
 * "Tạo khách từ chat cá nhân" (owner 27/12/2026): paste the chat, the machine
 * fills what it can (green), staff checks and creates the Lead. Nothing about
 * the customer is saved before a button here is pressed.
 */
export function ManualLeadForm({ canAssign, assignees, me, canUseAssistant, stageLabels, posts = null }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [reading, setReading] = useState(false)
  const [open, setOpen] = useState(false)
  const [v, setV] = useState<Values>(() => blank(me))
  /** null = follow the suggestion; typing makes it the person's own. */
  const [nextAction, setNextAction] = useState<string | null>(null)
  const [due, setDue] = useState<string | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [read, setRead] = useState<ChatRead | null>(null)
  const [filled, setFilled] = useState<Set<Filled>>(new Set())
  const [otherPhones, setOtherPhones] = useState<string[]>([])
  /** The post found in the chat; it may be older than the ones offered in the list. */
  const [readPost, setReadPost] = useState<PostRef | null>(null)
  /** Nobody looked at the field yet: the server searches the chat itself. */
  const [postChecked, setPostChecked] = useState(false)
  const [note, setNote] = useState<Note | null>(null)
  const [duplicates, setDuplicates] = useState<DuplicateHit[]>([])
  const [moreOpen, setMoreOpen] = useState(false)

  const byHand = (...keys: Filled[]) => setFilled((old) => new Set([...old].filter((k) => !keys.includes(k))))
  const set = (patch: Partial<Values>) => {
    setV((old) => ({ ...old, ...patch }))
    byHand(...(Object.keys(patch) as Filled[]))
    if ('phone' in patch || 'email' in patch) setDuplicates([])
    if ('postCode' in patch) setPostChecked(true)
    if ('chat' in patch && !v.postCode) setPostChecked(false)
  }

  const hasPhone = normalizePhone(v.phone).length >= 9
  const callBack = read?.callBackAt ? new Date(`${read.callBackAt}:00+07:00`) : null
  const callBackAt = callBack && callBack.getTime() > now.getTime() ? callBack : null
  const suggestedAction = !hasPhone ? ASK_PHONE : callBackAt ? 'Gọi lại cho khách' : REPLY_CUSTOMER
  const actionText = nextAction ?? suggestedAction
  // Untouched, the 30 working minutes count from the moment the button is pressed.
  const dueDate = (at: Date) => (due === null ? (callBackAt ?? replyDeadline(at)) : due ? new Date(due) : null)
  const dueIso = () => {
    const d = dueDate(new Date())
    return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null
  }

  const reset = () => {
    setV(blank(me))
    setNextAction(null)
    setDue(null)
    setRead(null)
    setFilled(new Set())
    setOtherPhones([])
    setReadPost(null)
    setPostChecked(false)
    setDuplicates([])
    setMoreOpen(false)
  }
  const show = () => {
    setNow(new Date())
    setNote(null)
    setOpen(true)
  }
  const done = (text: string, href: string) => {
    reset()
    setOpen(false)
    setNote({ ok: true, text, href })
    router.refresh()
  }

  const readChat = () => {
    // Outside the transition, so the button changes at once.
    setNote(null)
    setReading(true)
    start(async () => {
      const r = await readChatAction({ chat: v.chat, customerName: v.fullName, messagedOn: v.messagedOn }).catch(() => ({ ok: false as const, message: 'Mất kết nối. Bấm đọc lại lần nữa.' }))
      setReading(false)
      if (!r.ok) return setNote({ ok: false, text: r.message, reading: true })
      setNow(new Date())
      const got = new Set<Filled>()
      const patch: Partial<Values> = {}
      // What the chat does not say never wipes what staff already typed.
      const take = <K extends Filled & keyof Values>(key: K, value: Values[K] | null | undefined) => {
        if (!value) return
        patch[key] = value
        got.add(key)
      }
      take('phone', r.phones[0])
      take('email', r.emails[0])
      take('service', r.read?.service)
      take('intent', r.read?.intent)
      take('need', r.read?.need)
      take('postCode', r.post?.code)
      setReadPost(r.post)
      if (r.post) setPostChecked(true)
      setV((old) => ({ ...old, ...patch }))
      setFilled(got)
      setRead(r.read)
      setOtherPhones(r.phones.slice(1))
      setDuplicates(r.duplicates)
      if (r.emails[0]) setMoreOpen(true)
      if (r.notice) setNote({ ok: false, text: r.notice, reading: true })
    })
  }

  const create = (force: boolean, thenReply: boolean) =>
    start(async () => {
      setNote(null)
      const { chat, postCode, ...rest } = v
      const r = await createManualLeadAction({ ...rest, message: chat, postCode: postChecked ? postCode : undefined, questions: read?.questions, nextAction: actionText, nextActionDueIso: dueIso() }, force)
      setDuplicates(r.duplicates ?? [])
      if (!r.ok) return setNote(r.duplicates ? null : { ok: false, text: r.message })
      if (thenReply && r.id) return router.push(`/admin/ai-hub/ban-hang?lead=${r.id}`)
      done(hasPhone ? 'Đã tạo Lead.' : 'Đã tạo Lead, hẹn xin số điện thoại của khách.', findHref(v.phone.trim() || v.fullName.trim()))
    })

  const addToOld = (d: DuplicateHit) =>
    start(async () => {
      setNote(null)
      const r = await addChatToLeadAction(d.id, { channel: v.channel, messagedOn: v.messagedOn, service: serviceText(v.service, v.need), chat: v.chat, postCode: postChecked ? v.postCode : undefined, nextAction: actionText, nextActionDueIso: dueIso() })
      if (!r.ok) return setNote({ ok: false, text: r.message })
      done(r.message, findHref(d.match === 'phone' ? v.phone.trim() : v.email.trim()))
    })

  const typedPost = normalizePostCode(v.postCode)
  const post = [...(readPost ? [readPost] : []), ...(posts ?? [])].find((p) => p.code === typedPost)
  const postName = (p: PostRef) => `${CHANNEL_SPECS[p.channel].label}: ${p.title}`
  const tone = (key: Filled) => (filled.has(key) ? 'border-emerald-400 bg-emerald-50' : 'border-border')
  const from = (key: Filled, machine: string, usual: string) => (filled.has(key) ? machine : usual)

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={show} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:opacity-90">
          <UserPlus className="size-4" aria-hidden /> Dán chat, tạo Lead
        </button>
        {note && (
          <span role="status" className="inline-flex flex-wrap items-center gap-1.5 text-sm text-emerald-800">
            <CheckCircle2 className="size-4" aria-hidden /> {note.text}
            {note.href && (
              <Link href={note.href} className="font-semibold text-mv-journey-blue hover:underline">
                Xem khách
              </Link>
            )}
          </span>
        )}
      </div>
    )
  }

  const warning = (text: string) => (
    <p role="status" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {text}
    </p>
  )
  const tooLong = v.chat.length > CHAT_MAX
  const canReply = canUseAssistant && canDraftReply(v.service)
  return (
    <form
      className="space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6"
      onSubmit={(e) => {
        e.preventDefault()
        create(false, (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'reply')
      }}
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="min-w-0 space-y-3">
          <div>
            <h2 className="font-display text-base font-bold text-foreground">1. Dán đoạn chat</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Chỉ dán phần khách hỏi mua dịch vụ, bỏ chuyện riêng.</p>
          </div>
          <textarea
            aria-label="Đoạn chat với khách"
            value={v.chat}
            onChange={(e) => set({ chat: e.target.value })}
            rows={9}
            placeholder="Chép tin nhắn trong Zalo hoặc Facebook rồi dán vào đây. Khách gọi điện thì ghi tóm tắt."
            className={cn('w-full rounded-lg border bg-white p-3 text-sm leading-relaxed text-foreground', tooLong ? 'border-red-500' : 'border-border')}
          />
          {tooLong && (
            <p className="text-xs font-medium text-red-700">
              Đoạn chat dài {v.chat.length.toLocaleString('vi-VN')} ký tự, tối đa {CHAT_MAX.toLocaleString('vi-VN')}. Bỏ bớt phần không liên quan.
            </p>
          )}
          <button type="button" onClick={readChat} disabled={pending || tooLong || !v.chat.trim()} className={outline}>
            {reading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {reading ? 'Phượng đang đọc…' : 'Đọc đoạn chat'}
          </button>
          {note?.reading && warning(note.text)}
          {read && read.questions.length > 0 && (
            <div className="rounded-lg bg-secondary/60 p-3 text-sm text-foreground">
              <p className="font-semibold">Nên hỏi lại khách</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {read.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="min-w-0 space-y-4">
          <h2 className="font-display text-base font-bold text-foreground">2. Kiểm tra lại rồi tạo Lead</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kênh">
              <select value={v.channel} onChange={(e) => set({ channel: e.target.value as ManualChannel })} className={cn(control, 'border-border')}>
                {MANUAL_CHANNELS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tên khách *" hint="Chép từ đầu khung chat">
              <input required value={v.fullName} onChange={(e) => set({ fullName: e.target.value })} maxLength={120} placeholder="Tên Zalo cũng được" className={cn(control, 'border-border')} />
            </Field>
            <Field
              label="Số điện thoại"
              hint={!v.phone.trim() ? 'Vẫn tạo được Lead, sẽ nhắc xin số' : otherPhones.length ? `Đoạn chat còn số khác: ${otherPhones.join(', ')}` : from('phone', 'Lấy từ đoạn chat, kiểm tra đúng số của khách', '')}
            >
              <input type="tel" inputMode="tel" value={v.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={30} placeholder="Chưa có số" className={cn(control, v.phone.trim() ? tone('phone') : 'border-amber-400 bg-amber-50 placeholder:text-amber-900')} />
            </Field>
            <Field label="Loại khách" hint={from('intent', 'Phượng đọc', '')}>
              <select value={v.intent} onChange={(e) => set({ intent: e.target.value as Values['intent'] })} className={cn(control, tone('intent'))}>
                <option value="individual">Khách lẻ & gia đình</option>
                <option value="corporate">Doanh nghiệp & đoàn thể</option>
              </select>
            </Field>
            <Field label="Dịch vụ" hint={from('service', 'Phượng đọc', '')}>
              <select value={v.service} onChange={(e) => set({ service: e.target.value })} className={cn(control, tone('service'))}>
                <option value="">Chưa rõ</option>
                {LEAD_SERVICES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Khách nhắn ngày" hint="Để hiểu đúng “thứ 7 này”. Chat cũ thì đổi ngày rồi bấm đọc lại">
              <input type="date" required value={v.messagedOn} max={todayInVietnam(now)} onChange={(e) => set({ messagedOn: e.target.value })} className={cn(control, 'border-border')} />
            </Field>
            <Field label="Nhu cầu" className="sm:col-span-2" hint={read?.details.length ? `Phượng đọc thêm: ${read.details.join(', ')}` : from('need', 'Phượng đọc', '')}>
              <input value={v.need} onChange={(e) => set({ need: e.target.value })} maxLength={120} placeholder="VD: Sapa 3 ngày, 4 người, cuối tháng 1" className={cn(control, tone('need'))} />
            </Field>
            {posts && (
              <Field
                label="Khách đến từ bài nào"
                className="sm:col-span-2"
                hint={post ? postName(post) : v.postCode.trim() ? 'Chưa thấy bài mang mã này trong danh sách, hệ thống sẽ kiểm tra khi lưu' : 'Khách nhắn mã trong bài thì máy tự điền. Không có mã thì để trống'}
              >
                <input value={v.postCode} onChange={(e) => set({ postCode: e.target.value })} list="ma-bai" maxLength={20} autoComplete="off" placeholder="Mã bài, VD: HQ47" className={cn(control, tone('postCode'))} />
                <datalist id="ma-bai">
                  {posts.map((p) => (
                    <option key={p.code} value={p.code}>
                      {postName(p)}
                    </option>
                  ))}
                </datalist>
              </Field>
            )}
            <Field label="Hẹn liên hệ lại" hint={nextAction === null && callBackAt ? read?.callBackNote : undefined}>
              <input value={actionText} onChange={(e) => setNextAction(e.target.value)} maxLength={300} className={cn(control, actionText === ASK_PHONE ? 'border-amber-400 bg-amber-50' : nextAction === null ? 'border-emerald-400 bg-emerald-50' : 'border-border')} />
            </Field>
            <Field label="Hạn" hint={due === null && !callBackAt ? '30 phút trong giờ làm việc (8:00–17:30, thứ 2 đến thứ 7)' : undefined}>
              <input type="datetime-local" value={due ?? toLocalInput(dueDate(now)?.toISOString() ?? '')} onChange={(e) => setDue(e.target.value)} className={cn(control, due === null ? 'border-emerald-400 bg-emerald-50' : 'border-border')} />
            </Field>
          </div>

          <details open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
            <summary className="cursor-pointer text-sm font-semibold text-mv-journey-blue">Email, đơn vị{canAssign && assignees.length > 0 ? ', người phụ trách' : ''}</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Email" hint={from('email', 'Lấy từ đoạn chat', '')}>
                <input type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} maxLength={160} className={cn(control, tone('email'))} />
              </Field>
              <Field label="Đơn vị / công ty">
                <input value={v.organization} onChange={(e) => set({ organization: e.target.value })} maxLength={160} className={cn(control, 'border-border')} />
              </Field>
              {canAssign && assignees.length > 0 && (
                <Field label="Người phụ trách">
                  <select value={v.assignTo} onChange={(e) => set({ assignTo: e.target.value })} className={cn(control, 'border-border')}>
                    {assignees.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.id === me ? `${a.name} (tôi)` : a.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>
          </details>

          {note && !note.ok && !note.reading && warning(note.text)}

          {duplicates.length > 0 ? (
            <DuplicateList
              duplicates={duplicates}
              stageLabels={stageLabels}
              action={(d) => (
                <button type="button" disabled={pending} onClick={() => addToOld(d)} className="rounded-lg bg-amber-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  Ghi vào khách cũ
                </button>
              )}
            >
              <button type="button" disabled={pending || tooLong || !v.fullName.trim()} onClick={() => create(true, false)} className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-600/40 disabled:opacity-50">
                Vẫn tạo mới
              </button>
              <span className="text-xs">{v.fullName.trim() ? 'Chỉ tạo mới khi đây là một yêu cầu khác.' : 'Muốn tạo mới thì điền tên khách trước.'}</span>
            </DuplicateList>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" value="create" disabled={pending || tooLong} className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
                {pending && !reading ? 'Đang kiểm tra…' : 'Tạo Lead'}
              </button>
              {canReply && (
                <button type="submit" value="reply" disabled={pending || tooLong} className={outline}>
                  Tạo Lead và soạn tin trả lời
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-3 text-sm font-semibold text-muted-foreground hover:text-foreground">
                Đóng
              </button>
            </div>
          )}
          {canUseAssistant && !canReply && <p className="text-xs text-muted-foreground">Trợ lý bán hàng chưa soạn được tin cho dịch vụ này, anh/chị trả lời khách như thường.</p>}
        </section>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Số điện thoại, email, số giấy tờ và tên khách ở ô Tên khách được che trước khi gửi cho AI đọc. Chưa lưu gì cho đến khi anh/chị bấm tạo.
      </p>
    </form>
  )
}
