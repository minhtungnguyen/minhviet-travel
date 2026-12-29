'use client'

import { useState, useTransition } from 'react'
import { Globe, Newspaper, Plus, ShieldCheck, Sparkles } from 'lucide-react'
import {
  deleteSourceAction,
  deleteTopicAction,
  saveSourceAction,
  saveTopicAction,
  toggleSourceAction,
  toggleTopicAction,
  type AiMarketingActionResult,
} from '@/app/admin/ai-hub/truyen-thong/actions'
import { runTopicNowAction } from '@/app/admin/ai-hub/truyen-thong/run-actions'
import type { AiSource, AiTopic } from '@/app/admin/ai-hub/truyen-thong/load'
import {
  DEFAULT_NEWS_MAX_AGE_DAYS,
  MAX_NEWS_MAX_AGE_DAYS,
  MAX_POSTS_PER_WEEK,
  PRODUCT_AREA_LABEL,
  PRODUCT_AREAS,
  SOURCE_TIER_LABEL,
  SOURCE_TIERS,
  TOPIC_CHANNEL_LABEL,
  TOPIC_CHANNELS,
  weeklyPlan,
  type SourceTier,
} from '@/lib/ai-marketing/config'
import { cn } from '@/lib/utils'

const input = 'h-9 w-full rounded-lg border border-border bg-background px-3 text-sm'

function useAction() {
  const [result, setResult] = useState<AiMarketingActionResult | null>(null)
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<AiMarketingActionResult>, after?: (r: AiMarketingActionResult) => void) =>
    start(async () => {
      const r = await fn()
      setResult(r)
      after?.(r)
    })
  return { result, pending, run }
}

function Result({ result }: { result: AiMarketingActionResult | null }) {
  if (!result) return null
  return <p className={cn('text-xs', result.ok ? 'text-emerald-700' : 'text-red-700')}>{result.message}</p>
}

function SourceRow({ source, canManage }: { source: AiSource; canManage: boolean }) {
  const { result, pending, run } = useAction()
  return (
    <li className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5', !source.isActive && 'opacity-60')}>
      <a href={`https://${source.domain}`} target="_blank" rel="noreferrer" className="font-mono text-sm font-semibold text-mv-journey-blue hover:underline">
        {source.domain}
      </a>
      <span className="text-sm text-foreground">{source.name}</span>
      {!source.isActive && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Đang tắt</span>}
      {canManage && (
        <span className="ml-auto inline-flex gap-3 text-xs">
          <button type="button" disabled={pending} onClick={() => run(() => toggleSourceAction(source.id, !source.isActive))} className="font-medium text-foreground hover:underline disabled:opacity-50">
            {source.isActive ? 'Tắt' : 'Bật'}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => window.confirm(`Xóa ${source.domain} khỏi danh sách?`) && run(() => deleteSourceAction(source.id))}
            className="font-medium text-muted-foreground hover:text-red-700 disabled:opacity-50"
          >
            Xóa
          </button>
        </span>
      )}
      {result && !result.ok && (
        <span className="basis-full">
          <Result result={result} />
        </span>
      )}
    </li>
  )
}

function AddSourceForm() {
  const [domain, setDomain] = useState('')
  const [name, setName] = useState('')
  const [tier, setTier] = useState<SourceTier>('official')
  const { result, pending, run } = useAction()
  return (
    <form
      className="grid gap-2 border-t border-border bg-muted/30 px-4 py-3 sm:grid-cols-[1fr_1.4fr_auto_auto]"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => saveSourceAction(null, { domain, name, tier, note: '' }),
          (r) => {
            if (r.ok) {
              setDomain('')
              setName('')
            }
          },
        )
      }}
    >
      <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="Tên miền, ví dụ japan.travel" className={input} aria-label="Tên miền" />
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên nguồn" className={input} aria-label="Tên nguồn" />
      <select value={tier} onChange={(e) => setTier(e.target.value as SourceTier)} className={input} aria-label="Nhóm">
        <option value="official">Nhóm A</option>
        <option value="news">Nhóm B</option>
      </select>
      <button type="submit" disabled={pending} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-mv-journey-blue px-4 text-sm font-semibold text-white disabled:opacity-60">
        <Plus className="size-4" aria-hidden /> Thêm nguồn
      </button>
      <div className="sm:col-span-4">
        <Result result={result} />
      </div>
    </form>
  )
}

function TopicForm({ topic, onDone }: { topic?: AiTopic; onDone?: () => void }) {
  const [title, setTitle] = useState(topic?.title ?? '')
  const [brief, setBrief] = useState(topic?.brief ?? '')
  const [productArea, setProductArea] = useState<string>(topic?.productArea ?? 'group_tour')
  const [linkPath, setLinkPath] = useState(topic?.linkPath ?? '')
  const [postsPerWeek, setPostsPerWeek] = useState(String(topic?.postsPerWeek ?? 1))
  const [newsMaxAgeDays, setNewsMaxAgeDays] = useState(String(topic?.newsMaxAgeDays ?? DEFAULT_NEWS_MAX_AGE_DAYS))
  const [channels, setChannels] = useState<string[]>(topic?.channels ?? ['web', 'facebook'])
  const { result, pending, run } = useAction()
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => saveTopicAction(topic?.id ?? null, { title, brief, productArea, linkPath, postsPerWeek, newsMaxAgeDays, channels }),
          (r) => {
            if (r.ok && !topic) {
              setTitle('')
              setBrief('')
            }
            if (r.ok) onDone?.()
          },
        )
      }}
    >
      <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2">
        Tên chủ đề
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} className={input} />
      </label>
      <label className="grid gap-1 text-xs font-medium text-foreground sm:col-span-2">
        Hướng dẫn cho AI (tìm gì, viết theo góc nào, lưu ý gì)
        <textarea value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={2000} rows={3} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
      </label>
      <label className="grid gap-1 text-xs font-medium text-foreground">
        Mảng sản phẩm
        <select value={productArea} onChange={(e) => setProductArea(e.target.value)} className={input}>
          {PRODUCT_AREAS.map((a) => (
            <option key={a} value={a}>
              {PRODUCT_AREA_LABEL[a]}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-foreground">
        Trang Minh Việt để dẫn link (không bắt buộc)
        <input value={linkPath} onChange={(e) => setLinkPath(e.target.value)} placeholder="/visa" className={input} />
      </label>
      <label className="grid content-start gap-1 text-xs font-medium text-foreground">
        Số bài nháp mỗi tuần
        <input type="number" min={0} max={MAX_POSTS_PER_WEEK} value={postsPerWeek} onChange={(e) => setPostsPerWeek(e.target.value)} className={input} />
      </label>
      <label className="grid content-start gap-1 text-xs font-medium text-foreground">
        Chỉ lấy tin trong bao nhiêu ngày gần nhất
        <input type="number" min={1} max={MAX_NEWS_MAX_AGE_DAYS} value={newsMaxAgeDays} onChange={(e) => setNewsMaxAgeDays(e.target.value)} className={input} />
        <span className="font-normal text-muted-foreground">Tin nóng: 3 ngày. Chủ đề khác: 10 ngày. Không có tin trong khoảng này thì AI không soạn bài.</span>
      </label>
      <fieldset className="grid content-start gap-1 text-xs font-medium text-foreground sm:col-span-2">
        <legend className="mb-1">Kênh</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {TOPIC_CHANNELS.map((c) => (
            <label key={c} className="inline-flex items-center gap-1.5 font-normal">
              <input type="checkbox" checked={channels.includes(c)} onChange={(e) => setChannels(e.target.checked ? [...channels, c] : channels.filter((x) => x !== c))} />
              {TOPIC_CHANNEL_LABEL[c]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="h-9 rounded-lg bg-mv-journey-blue px-4 text-sm font-semibold text-white disabled:opacity-60">
          {topic ? 'Lưu chủ đề' : 'Thêm chủ đề'}
        </button>
        <Result result={result} />
      </div>
    </form>
  )
}

function TopicRow({ topic, canManage, canRun }: { topic: AiTopic; canManage: boolean; canRun: boolean }) {
  const [editing, setEditing] = useState(false)
  const { result, pending, run } = useAction()
  const draft = useAction()
  return (
    <li className={cn('space-y-2 px-4 py-3', !topic.isActive && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold text-foreground">{topic.title}</span>
        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-900">{PRODUCT_AREA_LABEL[topic.productArea]}</span>
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">{topic.postsPerWeek} bài/tuần</span>
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', topic.newsMaxAgeDays <= 3 ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-900')}>Tin {topic.newsMaxAgeDays} ngày</span>
        {!topic.isActive && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Tạm dừng</span>}
        {(canManage || canRun) && (
          <span className="ml-auto inline-flex items-center gap-3 text-xs">
            {canRun && (
              <button
                type="button"
                disabled={draft.pending}
                onClick={() => draft.run(() => runTopicNowAction(topic.id))}
                className="inline-flex items-center gap-1 rounded-full bg-mv-journey-blue px-3 py-1 font-semibold text-white hover:bg-mv-journey-blue/90 disabled:opacity-60"
              >
                <Sparkles className="size-3.5" aria-hidden /> {draft.pending ? 'Đang gửi…' : 'Soạn ngay'}
              </button>
            )}
            {canManage && (
              <>
            <button type="button" onClick={() => setEditing(!editing)} className="font-medium text-mv-journey-blue hover:underline">
              {editing ? 'Đóng' : 'Sửa'}
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => toggleTopicAction(topic.id, !topic.isActive))} className="font-medium text-foreground hover:underline disabled:opacity-50">
              {topic.isActive ? 'Tạm dừng' : 'Bật lại'}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => window.confirm(`Xóa chủ đề "${topic.title}"?`) && run(() => deleteTopicAction(topic.id))}
              className="font-medium text-muted-foreground hover:text-red-700 disabled:opacity-50"
            >
              Xóa
            </button>
              </>
            )}
          </span>
        )}
      </div>
      {topic.brief && <p className="text-sm text-muted-foreground">{topic.brief}</p>}
      <p className="text-xs text-muted-foreground">
        Kênh: {topic.channels.map((c) => TOPIC_CHANNEL_LABEL[c]).join(', ')}
        {topic.linkPath && <> · Dẫn link: {topic.linkPath}</>}
      </p>
      {result && !result.ok && <Result result={result} />}
      <Result result={draft.result} />
      {editing && (
        <div className="rounded-lg border border-border bg-muted/30 p-3">
          <TopicForm topic={topic} onDone={() => setEditing(false)} />
        </div>
      )}
    </li>
  )
}

export function AiMarketingSettingsView({ ready, sources, topics, canManage, canRun = false }: { ready: boolean; sources: AiSource[]; topics: AiTopic[]; canManage: boolean; canRun?: boolean }) {
  const plan = weeklyPlan(topics)
  if (!ready) {
    return (
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-2xl font-bold text-foreground">Trợ lý truyền thông</h1>
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Chưa bật: cần chạy file SQL của Trợ lý truyền thông (migration 0056) trên cơ sở dữ liệu. Sau khi chạy, trang này hiện danh sách nguồn tin và chủ đề.
        </p>
      </div>
    )
  }
  return (
    <div className="max-w-5xl space-y-8">
      {!canManage && <p className="text-xs text-muted-foreground">Bạn không sửa được nguồn tin và chủ đề. Muốn thêm, nhờ Marketing hoặc quản lý.</p>}

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-foreground">Chủ đề ({topics.length})</h2>
          <p className={cn('text-sm font-medium', plan.gap === 0 ? 'text-emerald-700' : 'text-amber-800')}>
            Kế hoạch: {plan.planned} bài nháp/tuần (≈ {plan.perDay.toLocaleString('vi-VN')} bài/ngày) · mục tiêu {plan.target} bài/tuần
          </p>
        </div>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {topics.map((t) => (
            <TopicRow key={`${t.id}-${t.title}-${t.postsPerWeek}-${t.newsMaxAgeDays}-${t.isActive}`} topic={t} canManage={canManage} canRun={canRun} />
          ))}
          {topics.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">Chưa có chủ đề nào.</li>}
        </ul>
        {canManage && (
          <details className="rounded-xl border border-dashed border-border bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold text-mv-journey-blue">+ Thêm chủ đề</summary>
            <div className="mt-3">
              <TopicForm />
            </div>
          </details>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-foreground">Nguồn tin được phép ({sources.filter((s) => s.isActive).length} đang bật)</h2>
        {SOURCE_TIERS.map((tier) => (
          <div key={tier} className="overflow-hidden rounded-xl border border-border bg-card">
            <h3 className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-2 text-sm font-semibold text-foreground">
              {tier === 'official' ? <ShieldCheck className="size-4 text-emerald-600" aria-hidden /> : <Newspaper className="size-4 text-sky-600" aria-hidden />}
              {SOURCE_TIER_LABEL[tier]}
            </h3>
            <ul className="divide-y divide-border">
              {sources
                .filter((s) => s.tier === tier)
                .map((s) => (
                  <SourceRow key={`${s.id}-${s.isActive}`} source={s} canManage={canManage} />
                ))}
            </ul>
          </div>
        ))}
        {canManage && (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <h3 className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground">
              <Globe className="size-4 text-mv-journey-blue" aria-hidden /> Thêm nguồn (dán cả đường link cũng được, hệ thống tự lấy tên miền)
            </h3>
            <AddSourceForm />
          </div>
        )}
      </section>
    </div>
  )
}
