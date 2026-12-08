'use client'

import { useActionState, useEffect, useId, useRef, useState } from 'react'
import { BadgeCheck, Lock, MessageCircleQuestion, MessagesSquare, Send, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { contentRefFromUrl, trackEvent } from '@/lib/analytics/events'
import { submitCommentAction, type CommentActionState } from '@/lib/actions/comment-action'
import { checkComment, normalizeText, type CommentField, type CommentKind, type CommentVariant, type PublicComment } from '@/lib/comments/comments'
import type { CommentContent } from '@/lib/comments/comment-content'

type Props = {
  variant: CommentVariant
  pagePath: string
  pageTitle: string
  comments: PublicComment[]
  content: CommentContent
}

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts.at(-1)?.[0] ?? '') + (parts.length > 1 ? (parts[0][0] ?? '') : '')).toUpperCase()
}

function CommentItem({ comment, content }: { comment: PublicComment; content: CommentContent }) {
  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-mv-ice-blue to-mv-cream text-sm font-bold text-mv-royal">
          {initials(comment.authorName)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-mv-deep-navy">{comment.authorName}</span>
            {comment.verifiedBooking && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                <BadgeCheck className="size-3.5" aria-hidden /> {content.labels.verifiedBooking}
              </span>
            )}
            <time className="text-xs text-muted-foreground" dateTime={comment.createdAt}>
              {dateFmt.format(new Date(comment.createdAt))}
            </time>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-foreground/85">{comment.body}</p>
          {comment.replies.length > 0 && (
            <ul className="mt-3 space-y-2">
              {comment.replies.map((r) => (
                <li key={r.id} className="rounded-xl border-l-4 border-mv-gold bg-mv-cream/60 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-mv-royal">{r.isStaffReply ? content.labels.staffReply : r.authorName}</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{r.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  )
}

function CommentForm({ kind, pagePath, pageTitle, content }: { kind: CommentKind; pagePath: string; pageTitle: string; content: CommentContent }) {
  const formId = useId()
  const [state, action, pending] = useActionState<CommentActionState, FormData>(submitCommentAction, { status: 'idle' })
  // Controlled, so an error never wipes what the visitor typed (React resets
  // uncontrolled forms after every action).
  const [values, setValues] = useState({ authorName: '', authorEmail: '', authorPhone: '', body: '' })
  // Same rules as the server (lib/comments/comments.ts), checked first in the
  // browser so the visitor sees what to fix without a round trip.
  const [clientError, setClientError] = useState<{ field?: CommentField; message: string } | null>(null)
  // Set in the browser after load: a bot posting the raw HTML has no start time.
  const startedAt = useRef(0)
  useEffect(() => {
    startedAt.current = Date.now()
  }, [])
  // GA4 `comment_submit` once per accepted post (no name, email, phone or text).
  const reported = useRef<CommentActionState | null>(null)
  useEffect(() => {
    if (state.status !== 'success' || reported.current === state) return
    reported.current = state
    trackEvent('comment_submit', { ...contentRefFromUrl(pagePath), comment_kind: kind })
  }, [state, pagePath, kind])
  const [handled, setHandled] = useState<CommentActionState>(state)
  if (state !== handled) {
    setHandled(state)
    // Keep name, email and phone so a second question needs no retyping.
    if (state.status === 'success') setValues({ ...values, body: '' })
  }
  const submit = (formData: FormData) => {
    const check = checkComment({
      authorName: normalizeText(values.authorName),
      authorEmail: values.authorEmail.trim(),
      authorPhone: values.authorPhone,
      body: normalizeText(values.body),
    })
    if (!check.ok) {
      setClientError({ field: check.field, message: check.message })
      if (check.field) document.getElementById(`${formId}-${check.field}`)?.focus()
      return
    }
    setClientError(null)
    formData.set('startedAt', String(startedAt.current))
    action(formData)
  }
  const bind = (name: keyof typeof values) => ({
    name,
    value: values[name],
    id: `${formId}-${name}`,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }))
      if (clientError?.field === name) setClientError(null)
    },
  })

  const placeholder =
    kind === 'QUESTION' ? content.form.questionPlaceholder : kind === 'EXPERIENCE' ? content.form.experiencePlaceholder : content.form.commentPlaceholder
  const err = (name: CommentField) =>
    clientError ? (clientError.field === name ? clientError.message : null) : state.status === 'error' && state.field === name ? state.message : null
  const describedBy = (name: CommentField) => (err(name) ? `${formId}-${name}-error` : undefined)
  const inputClass =
    'w-full rounded-xl border border-mv-border-soft bg-white px-3.5 py-2.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-mv-journey-blue focus:ring-2 focus:ring-mv-journey-blue/20'

  return (
    <form action={submit} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5" noValidate>
      <input type="hidden" name="pagePath" value={pagePath} />
      <input type="hidden" name="pageTitle" value={pageTitle} />
      <input type="hidden" name="kind" value={kind} />
      {/* Honeypot: hidden from people, filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-mv-deep-navy">{content.form.nameLabel} *</span>
          <input {...bind('authorName')} required minLength={2} maxLength={60} autoComplete="name" className={inputClass} aria-invalid={Boolean(err('authorName'))} aria-describedby={describedBy('authorName')} />
          {err('authorName') && <span id={`${formId}-authorName-error`} className="mt-1 block text-xs text-mv-offer-red">{err('authorName')}</span>}
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-mv-deep-navy">{content.form.contactEmailLabel} *</span>
          <input
            {...bind('authorEmail')}
            type="email"
            required
            maxLength={120}
            autoComplete="email"
            inputMode="email"
            placeholder={content.form.contactEmailPlaceholder}
            className={inputClass}
            aria-invalid={Boolean(err('authorEmail'))}
            aria-describedby={describedBy('authorEmail') ?? `${formId}-contact-hint`}
          />
          {err('authorEmail') && <span id={`${formId}-authorEmail-error`} className="mt-1 block text-xs text-mv-offer-red">{err('authorEmail')}</span>}
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-mv-deep-navy">{content.form.contactPhoneLabel} *</span>
          <input
            {...bind('authorPhone')}
            type="tel"
            required
            maxLength={20}
            autoComplete="tel"
            inputMode="tel"
            placeholder={content.form.contactPhonePlaceholder}
            className={inputClass}
            aria-invalid={Boolean(err('authorPhone'))}
            aria-describedby={describedBy('authorPhone') ?? `${formId}-contact-hint`}
          />
          {err('authorPhone') && <span id={`${formId}-authorPhone-error`} className="mt-1 block text-xs text-mv-offer-red">{err('authorPhone')}</span>}
        </label>
      </div>
      <p id={`${formId}-contact-hint`} className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0 text-mv-journey-blue" aria-hidden /> {content.form.contactHint}
      </p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block font-semibold text-mv-deep-navy">{content.form.bodyLabel} *</span>
        <textarea {...bind('body')} required minLength={5} maxLength={2000} rows={3} placeholder={placeholder} className={cn(inputClass, 'resize-y')} aria-invalid={Boolean(err('body'))} aria-describedby={describedBy('body')} />
        {err('body') && <span id={`${formId}-body-error`} className="mt-1 block text-xs text-mv-offer-red">{err('body')}</span>}
      </label>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{content.form.bodyPrivacyNote}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-full bg-mv-offer-red px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
        >
          <Send className="size-4" aria-hidden /> {pending ? 'Đang gửi…' : content.form.submitLabel}
        </button>
        <p role="status" aria-live="polite" className={cn('text-sm', state.status === 'success' ? 'font-medium text-emerald-700' : 'text-mv-offer-red')}>
          {state.status === 'success' && !clientError ? state.message : clientError && !clientError.field ? clientError.message : !clientError && state.status === 'error' && !state.field ? state.message : ''}
        </p>
      </div>
    </form>
  )
}

/**
 * Brief mục 19. Tours: two tabs, "Hỏi đáp" (questions, answered by staff)
 * and "Trải nghiệm" (stories from people who went; the "Đã tham gia tour"
 * badge only when staff matched a booking). Articles: one comment list.
 * No star ratings, no sample posts.
 */
export function PageCommentsClient({ variant, pagePath, pageTitle, comments, content }: Props) {
  const [tab, setTab] = useState<CommentKind>(variant === 'tour' ? 'QUESTION' : 'COMMENT')
  const shown = comments.filter((c) => c.kind === tab)
  const title = variant === 'tour' ? content.tour.title : content.article.title
  const intro = variant === 'tour' ? content.tour.intro : content.article.intro
  const empty = tab === 'QUESTION' ? content.tour.questionEmpty : tab === 'EXPERIENCE' ? content.tour.experienceEmpty : content.article.empty
  const count = (kind: CommentKind) => comments.filter((c) => c.kind === kind).length

  return (
    <section id="hoi-dap" aria-labelledby="hoi-dap-title" className="scroll-mt-28 rounded-3xl bg-gradient-to-br from-mv-ice-blue via-white to-mv-cream p-5 ring-1 ring-mv-journey-blue/10 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mv-journey-blue text-white shadow-sm">
          <MessagesSquare className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id="hoi-dap-title" className="font-display text-2xl font-bold text-mv-deep-navy">
            {title} {comments.length > 0 && <span className="text-lg font-semibold text-muted-foreground">({comments.length})</span>}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground/75 sm:text-[15px]">{intro}</p>
        </div>
      </div>

      {variant === 'tour' && (
        <div role="tablist" aria-label={title} className="mt-6 inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5">
          {(
            [
              ['QUESTION', content.tour.questionTab, MessageCircleQuestion],
              ['EXPERIENCE', content.tour.experienceTab, Sparkles],
            ] as const
          ).map(([kind, label, Icon]) => (
            <button
              key={kind}
              type="button"
              role="tab"
              aria-selected={tab === kind}
              onClick={() => setTab(kind)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition',
                tab === kind ? 'bg-mv-journey-blue text-white shadow' : 'text-mv-deep-navy hover:bg-mv-ice-blue',
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
              {count(kind) > 0 && <span className={cn('text-xs', tab === kind ? 'text-white/80' : 'text-muted-foreground')}>{count(kind)}</span>}
            </button>
          ))}
        </div>
      )}
      {tab === 'EXPERIENCE' && <p className="mt-3 text-xs text-muted-foreground">{content.tour.experienceNote}</p>}

      <div className="mt-5 space-y-5">
        <CommentForm key={tab} kind={tab} pagePath={pagePath} pageTitle={pageTitle} content={content} />
        {shown.length > 0 ? (
          <ul className="space-y-3">
            {shown.map((c) => (
              <CommentItem key={c.id} comment={c} content={content} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-mv-journey-blue/25 bg-white/70 px-4 py-6 text-center text-sm text-muted-foreground">{empty}</p>
        )}
      </div>
    </section>
  )
}
