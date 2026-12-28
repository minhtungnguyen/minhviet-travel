'use client'

import Link from 'next/link'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, CheckCircle2, Copy, ExternalLink, ImageIcon, ListTree, Undo2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { LibraryDialog } from '@/components/admin/content-editor/media-picker'
import { ArticleBodyEditor, isLibraryId } from '@/components/admin/content-editor/article-body-editor'
import type { BodyMediaInfo } from '@/components/admin/news/body-images-panel'
import {
  deleteNewsAction,
  duplicateNewsAction,
  saveNewsAction,
  unpublishNewsAction,
  type NewsIntent,
} from '@/app/admin/tin-tuc/actions'
import { isoToVnLocal, joinArticleBody, splitArticleBody, vnLocalToIso, type BodyEdit } from '@/lib/content/article-form-codec'
import { articleBodyIssues } from '@/lib/content/article-body-issues'
import { CONTENT_BASE_PATH } from '@/constants/content'
import { buildTableOfContents } from '@/modules/content/domain/article-content'
import { NEWS_STATUS_STYLE } from '@/components/admin/news/news-status'
import { ServiceTopicPicker } from '@/components/admin/news/service-topic-picker'
import type { ServiceTopic } from '@/modules/content/domain/service-topics'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'
import type { MediaImageOption } from '@/app/admin/noi-dung/media-actions'
import { cn } from '@/lib/utils'
import { PipelineCard } from '@/components/admin/pipeline/pipeline-card'
import type { PipelineView } from '@/lib/pipelines/types'
import { REASON_MAX, REASON_MIN } from '@/lib/pipelines/evaluate'
import { SeoAutoPreview } from '@/components/admin/seo/seo-auto-preview'
import { articleAutoSeo, bodyLeadParagraphs } from '@/lib/seo/auto-seo'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary disabled:opacity-60'
const AREA = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-primary disabled:opacity-60'

function Field({ label, hint, children, className, counter }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; counter?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="flex items-baseline justify-between gap-2 text-sm font-medium text-foreground">
        {label}
        {counter && <span className="text-xs font-normal text-muted-foreground">{counter}</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-base font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

export type NewsFormArticle = {
  id: string
  slug: string
  title: string
  excerpt: string | null
  body: ArticleBlock[]
  primaryCategoryId: string
  authorId: string | null
  featuredMediaId: string | null
  coverImagePath: string | null
  coverUrl: string | null
  schemaType: 'Article' | 'BlogPosting' | 'NewsArticle'
  isFeatured: boolean
  status: ContentLifecycleStatus
  publishedAt: string | null
  updatedAt: string
}

export type NewsFormCan = { create: boolean; update: boolean; review: boolean; publish: boolean; delete: boolean; seo: boolean }

/**
 * Admin → Tin tức editor. Plain-text body (see lib/content/article-form-codec.ts)
 * so staff can paste from Word, Zalo or a Facebook post. Images go in with
 * “Chèn ảnh” and stay where the marker line sits.
 */
export function NewsArticleForm({
  websiteId,
  categories,
  authors,
  article,
  seo,
  can,
  pipeline,
  ownPostLocked = false,
  bodyMedia,
  serviceTopics,
  serving,
  brandCovers,
}: {
  /** Kho ảnh bìa photos (lib/brand-cover) for the "Ảnh bìa thương hiệu" buttons; edit page only. */
  brandCovers?: { key: string; place: string }[]
  /** Topic list (migration 0047). null/undefined = not available: the fields are hidden. */
  serviceTopics?: ServiceTopic[] | null
  /** This article's linked topics + "Hiển thị đến"; null = not available. */
  serving?: { topicIds: string[]; expiresAt: string | null } | null
  /** URL and pixel size of the Media Library photos already in the body (Admin preview). */
  bodyMedia?: BodyMediaInfo
  websiteId: string
  categories: { id: string; parentId: string | null; name: string; status: string }[]
  authors: { id: string; name: string }[]
  article?: NewsFormArticle
  seo?: { title: string; description: string }
  can: NewsFormCan
  /** Step card (lib/pipelines); absent on "Viết bài mới". */
  pipeline?: PipelineView
  /** This person may publish but the post is their own: they send it for review instead (Quản trị viên exempt). */
  ownPostLocked?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  /** "Trả lại người viết": open reason box + its text. */
  const [returning, setReturning] = useState(false)
  const [returnReason, setReturnReason] = useState('')
  /** May approve + publish this post now (publish right, and not their own post unless Quản trị viên). */
  const canApprovePublish = can.publish && !ownPostLocked
  const [pickingCover, setPickingCover] = useState(false)

  const status = article?.status ?? 'DRAFT'
  const isLive = status === 'PUBLISHED' || status === 'SCHEDULED'
  const readOnly = article ? !can.update || (isLive && !can.publish) : !can.create
  const initial = useMemo(() => splitArticleBody(article?.body ?? []), [article?.body])
  const [kept, setKept] = useState<ArticleBlock[]>(initial.kept)

  const [f, setF] = useState({
    title: article?.title ?? '',
    slug: article?.slug ?? '',
    excerpt: article?.excerpt ?? '',
    bodyText: initial.text,
    sources: initial.sources,
    categoryId: article?.primaryCategoryId ?? categories.find((c) => c.status === 'ACTIVE')?.id ?? '',
    authorId: article?.authorId ?? authors[0]?.id ?? '',
    featuredMediaId: article?.featuredMediaId ?? '',
    coverImagePath: article?.featuredMediaId ? '' : article?.coverImagePath ?? '',
    coverUrl: article?.coverUrl ?? '',
    schemaType: article?.schemaType ?? 'NewsArticle',
    isFeatured: article?.isFeatured ?? false,
    seoTitle: seo?.title ?? '',
    seoDescription: seo?.description ?? '',
    publishedAt: isoToVnLocal(article?.publishedAt),
    serviceTopicIds: serving?.topicIds ?? ([] as string[]),
    expiresAt: isoToVnLocal(serving?.expiresAt),
  })
  // Fields of migration 0047 are shown (and sent) only when the database has them.
  const servingReady = Boolean(serviceTopics) && (!article || serving !== null)
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => {
    setSaved(null)
    setF((prev) => ({ ...prev, [key]: value }))
  }
  const text = (key: keyof typeof f) => ({
    value: f[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
    disabled: readOnly,
  })

  const coverPreview = f.coverUrl || f.coverImagePath || undefined
  const publicUrl = `${CONTENT_BASE_PATH}/${f.slug || article?.slug || 'duong-dan-bai-viet'}`

  function pickCover(option: MediaImageOption) {
    setPickingCover(false)
    if (!isLibraryId(option.id)) {
      setError('Ảnh đã tải lên nhưng chưa vào được thư viện Media. Hãy thử lại hoặc chọn ảnh khác.')
      return
    }
    setSaved(null)
    setF((prev) => ({ ...prev, featuredMediaId: option.id, coverImagePath: '', coverUrl: option.url }))
  }

  function applyEdit(edit: BodyEdit) {
    setKept(edit.kept)
    set('bodyText', edit.text)
  }

  const bodyBlocks = useMemo(() => joinArticleBody(f.bodyText, kept, f.sources), [f.bodyText, kept, f.sources])
  // Same formula as the public page (lib/seo/auto-seo.ts), shown under the empty SEO fields.
  const autoSeo = articleAutoSeo({ title: f.title || 'Tiêu đề bài viết', excerpt: f.excerpt, firstParagraphs: bodyLeadParagraphs(bodyBlocks) })
  const toc = useMemo(() => buildTableOfContents(bodyBlocks), [bodyBlocks])
  const bodyIssues = useMemo(() => articleBodyIssues(bodyBlocks), [bodyBlocks])

  function submit(intent: NewsIntent) {
    setError(null)
    if (intent === 'return' && returnReason.trim().length < REASON_MIN) return setError(`Hãy ghi lý do trả lại (ít nhất ${REASON_MIN} ký tự) để người viết biết cần sửa gì.`)
    if (!f.title.trim()) return setError('Hãy nhập tiêu đề bài viết.')
    if (!f.categoryId) return setError('Hãy chọn chuyên mục.')
    const opt = (value: string) => value.trim() || undefined
    const body = joinArticleBody(f.bodyText, kept, f.sources)
    const issues = articleBodyIssues(body)
    if (issues.length) return setError(`Nội dung bài chưa lưu được: ${issues[0]}`)
    const cover = f.featuredMediaId
      ? { featuredMediaId: f.featuredMediaId, coverImagePath: article ? null : undefined }
      : { featuredMediaId: article ? null : undefined, coverImagePath: opt(f.coverImagePath) ?? (article ? null : undefined) }
    const payload: Record<string, unknown> = {
      title: f.title.trim(),
      slug: opt(f.slug),
      excerpt: article ? f.excerpt.trim() || null : opt(f.excerpt),
      body,
      primaryCategoryId: f.categoryId,
      authorId: f.authorId || (article ? null : undefined),
      schemaType: f.schemaType,
      isFeatured: f.isFeatured,
      ...cover,
    }
    if (!article) {
      payload.websiteId = websiteId
      payload.locale = 'vi'
    } else {
      payload.expectedUpdatedAt = article.updatedAt
    }
    const extra = {
      seo: can.seo ? { title: f.seoTitle.trim(), description: f.seoDescription.trim() } : undefined,
      publishedAt: can.publish ? vnLocalToIso(f.publishedAt) ?? null : null,
      serving: servingReady ? { serviceTopicIds: f.serviceTopicIds, expiresAt: vnLocalToIso(f.expiresAt) ?? null } : undefined,
      reason: intent === 'return' ? returnReason.trim() : undefined,
    }
    startTransition(async () => {
      const result = await saveNewsAction(article?.id ?? null, payload, extra, intent)
      if (!result.ok) {
        setError(result.message)
        return
      }
      const sentForReview = result.warning?.startsWith('Đã lưu và gửi duyệt')
      if (result.warning && !sentForReview) setError(result.warning)
      setSaved(
        sentForReview
          ? (result.warning as string)
          : intent === 'publish'
          ? 'Đã đăng lên website.'
          : intent === 'review'
            ? 'Đã lưu và gửi quản lý duyệt.'
            : intent === 'return'
              ? 'Đã trả bài về bản nháp cho người viết.'
              : 'Đã lưu.',
      )
      if (intent === 'return') {
        setReturning(false)
        setReturnReason('')
      }
      if (!article && result.id) router.replace(`/admin/tin-tuc/${result.id}`)
      else router.refresh()
    })
  }

  function run(action: () => Promise<{ ok: boolean; message?: string; id?: string }>, done: (id?: string) => void) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setError(result.message ?? 'Có lỗi xảy ra.')
      else done(result.id)
    })
  }

  const futureDate = f.publishedAt && vnLocalToIso(f.publishedAt) && new Date(vnLocalToIso(f.publishedAt) as string) > new Date()

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        submit(isLive ? 'publish' : 'draft')
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/tin-tuc" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Danh sách bài viết
        </Link>
        {article && (
          <div className="flex items-center gap-3 text-sm">
            <span className={cn('rounded-full px-3 py-1 font-medium', NEWS_STATUS_STYLE[status].cls)}>{NEWS_STATUS_STYLE[status].label}</span>
            {status === 'PUBLISHED' && (
              <a href={`${CONTENT_BASE_PATH}/${article.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                Xem trên website <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {readOnly && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {isLive ? 'Bài đang hiển thị trên website: chỉ người có quyền đăng bài mới sửa được.' : 'Tài khoản của bạn chỉ có quyền xem.'}
        </p>
      )}
      {pipeline ? (
        <PipelineCard view={pipeline} />
      ) : (
        status === 'IN_REVIEW' &&
        !readOnly && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {canApprovePublish ? 'Bài đang chờ bạn duyệt. Đọc lại rồi bấm “Duyệt và đăng”, hoặc “Trả lại người viết”.' : 'Bài đã gửi duyệt. Quản lý sẽ đọc và đăng.'}
          </p>
        )
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card title="Bài viết">
            <Field label="Tiêu đề *" counter={`${f.title.length}/300`}>
              <input className={INPUT} required maxLength={300} {...text('title')} placeholder="VD: Minh Việt Travel đón đoàn 300 khách MICE tại Phú Quốc" />
            </Field>
            <Field label="Đường dẫn (slug)" hint={<>Để trống để tự tạo từ tiêu đề. Địa chỉ bài: <span className="font-mono">{publicUrl}</span></>}>
              <input className={INPUT} {...text('slug')} placeholder="minh-viet-don-doan-mice-phu-quoc" />
            </Field>
            <Field label="Tóm tắt" counter={`${f.excerpt.length}/500`} hint="2 đến 3 câu. Hiện dưới tiêu đề, trên thẻ bài và khi chia sẻ Facebook/Zalo.">
              <textarea className={AREA} rows={3} maxLength={500} {...text('excerpt')} />
            </Field>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">Nội dung</span>
              <ArticleBodyEditor
                value={{ text: f.bodyText, kept }}
                onChange={applyEdit}
                initialMedia={bodyMedia}
                issues={bodyIssues}
                readOnly={readOnly}
                onError={setError}
              />
              <div className={cn('rounded-lg border p-3 text-sm', toc.length >= 2 ? 'border-sky-200 bg-sky-50/60' : 'border-amber-200 bg-amber-50')}>
                <p className="flex items-center gap-1.5 font-medium">
                  <ListTree className="size-4" /> Mục lục của bài {toc.length >= 2 ? `(${toc.length} mục)` : ''}
                </p>
                {toc.length >= 2 ? (
                  <ol className="mt-2 space-y-0.5 text-[13px] text-muted-foreground">
                    {toc.map((t) => (
                      <li key={t.id} className={cn(t.level === 3 && 'pl-4')}>
                        {t.text}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-1 text-[13px] text-amber-900">
                    Mục lục tự tạo từ các tiêu đề mục trong bài và chỉ hiện khi bài có từ 2 tiêu đề trở lên. Đặt con trỏ vào dòng muốn làm tiêu đề rồi bấm “Tiêu đề mục” (hoặc gõ <code>## </code> ở đầu dòng).
                  </p>
                )}
              </div>
            </div>
          </Card>

          <Card title="Nguồn tham khảo" description="Mỗi dòng một nguồn, dạng “Tên nguồn: https://…”. Hiện ở cuối bài, giúp bài đáng tin hơn với người đọc và Google.">
            <textarea className={AREA} rows={4} {...text('sources')} placeholder={'Cục Xuất nhập cảnh: https://xuatnhapcanh.gov.vn\nVietnam Airlines: https://www.vietnamairlines.com'} />
          </Card>

          <Card title="SEO trên Google" description="Không cần điền: để trống thì website tự viết từ tiêu đề, tóm tắt và đoạn đầu của bài. Chỉ điền khi muốn viết khác.">
            <Field label="Tiêu đề SEO" counter={`${f.seoTitle.length}/70`} hint="Để trống: “Tiêu đề bài | Minh Việt Travel”, tự bỏ IN HOA, emoji, ≤ 60 ký tự.">
              <input className={INPUT} maxLength={70} placeholder={autoSeo.title} {...text('seoTitle')} disabled={readOnly || !can.seo} />
            </Field>
            <Field label="Mô tả SEO" counter={`${f.seoDescription.length}/170`} hint="Để trống: ghép từ Tóm tắt và đoạn đầu bài, kèm minhviettravel.com, ≤ 160 ký tự.">
              <textarea className={AREA} rows={3} maxLength={170} placeholder={autoSeo.description} {...text('seoDescription')} disabled={readOnly || !can.seo} />
            </Field>
            {!can.seo && <p className="text-xs text-amber-700">Tài khoản chưa có quyền sửa SEO (seo.metadata.update).</p>}
            <SeoAutoPreview
              path={publicUrl}
              autoTitle={autoSeo.title}
              autoDescription={autoSeo.description}
              manualTitle={f.seoTitle}
              manualDescription={f.seoDescription}
              onUseTitle={(v) => set('seoTitle', v)}
              onUseDescription={(v) => set('seoDescription', v)}
              disabled={readOnly || !can.seo}
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Đăng bài">
            {error && (
              <p className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
              </p>
            )}
            {saved && (
              <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2 className="size-4" /> {saved}
              </p>
            )}
            {can.publish && (canApprovePublish || isLive || status === 'APPROVED') && (
              <Field
                label="Ngày đăng (giờ Việt Nam)"
                hint={futureDate ? 'Ngày trong tương lai: bài tự hiện trên website vào đúng giờ này.' : 'Để trống để lấy lúc bấm đăng. Có thể chọn ngày cũ cho tin đã đăng trên Facebook.'}
              >
                <input type="datetime-local" className={INPUT} {...text('publishedAt')} />
              </Field>
            )}
            {!readOnly && (
              <div className="flex flex-col gap-2">
                {canApprovePublish || (can.publish && (status === 'PUBLISHED' || status === 'APPROVED')) ? (
                  <MVButton type="button" onClick={() => submit('publish')} loading={pending}>
                    {status === 'PUBLISHED' ? 'Lưu và cập nhật website' : status === 'APPROVED' ? 'Đăng lên website' : status === 'IN_REVIEW' ? 'Duyệt và đăng' : 'Lưu và đăng lên website'}
                  </MVButton>
                ) : (
                  (status === 'DRAFT' || (can.publish && status === 'ARCHIVED')) && (
                    <MVButton type="button" onClick={() => submit(can.publish ? 'publish' : 'review')} loading={pending}>
                      Lưu và gửi duyệt
                    </MVButton>
                  )
                )}
                {!isLive && (
                  <MVButton type="submit" variant="outline" loading={pending}>
                    Lưu nháp
                  </MVButton>
                )}
                {status === 'IN_REVIEW' && can.review && !returning && (
                  <MVButton type="button" variant="outline" onClick={() => setReturning(true)} loading={pending}>
                    <Undo2 /> Trả lại người viết
                  </MVButton>
                )}
                {status === 'IN_REVIEW' && can.review && returning && (
                  <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <label className="block text-sm font-medium text-amber-900" htmlFor="return-reason">
                      Lý do trả lại (bắt buộc)
                    </label>
                    <textarea
                      id="return-reason"
                      className={AREA}
                      rows={3}
                      maxLength={REASON_MAX}
                      placeholder="Ví dụ: Thêm giá tour và lịch khởi hành tháng 1."
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <MVButton type="button" size="sm" onClick={() => submit('return')} loading={pending}>
                        Gửi trả lại
                      </MVButton>
                      <MVButton type="button" size="sm" variant="ghost" onClick={() => setReturning(false)}>
                        Hủy
                      </MVButton>
                    </div>
                  </div>
                )}
                {isLive && can.publish && article && (
                  <MVButton
                    type="button"
                    variant="outline"
                    loading={pending}
                    onClick={() =>
                      run(
                        () => unpublishNewsAction(article.id),
                        () => {
                          setSaved('Đã gỡ khỏi website (về bản nháp).')
                          router.refresh()
                        },
                      )
                    }
                  >
                    Gỡ khỏi website
                  </MVButton>
                )}
              </div>
            )}
            {!can.publish && (
              <p className="text-xs text-muted-foreground">Bạn viết và gửi duyệt. Biên tập viên hoặc Quản trị viên sẽ duyệt và đăng lên website.</p>
            )}
            {can.publish && ownPostLocked && status !== 'PUBLISHED' && status !== 'APPROVED' && (
              <p className="text-xs text-muted-foreground">Đây là bài của bạn: gửi duyệt để một Biên tập viên khác hoặc Quản trị viên duyệt.</p>
            )}
            {article && (
              <div className="flex flex-wrap gap-4 border-t border-border pt-3 text-sm">
                {can.create && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                    onClick={() => run(() => duplicateNewsAction(article.id), (id) => id && router.push(`/admin/tin-tuc/${id}`))}
                  >
                    <Copy className="size-3.5" /> Nhân bản
                  </button>
                )}
                {can.delete && (
                  <button
                    type="button"
                    className="text-red-600 hover:underline"
                    onClick={() => {
                      if (!window.confirm('Xoá bài này? Bài mất khỏi web ngay, khôi phục được trong Thùng rác.')) return
                      run(() => deleteNewsAction(article.id), () => router.replace('/admin/tin-tuc'))
                    }}
                  >
                    Xoá bài
                  </button>
                )}
              </div>
            )}
          </Card>

          <Card title="Chuyên mục và tác giả">
            <Field label="Chuyên mục chính *" hint="Một chuyên mục: quyết định bài nằm ở mục nào trên trang Tin tức.">
              <select className={INPUT} {...text('categoryId')}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentId ? `— ${c.name}` : c.name}
                    {c.status !== 'ACTIVE' ? ' (đang ẩn)' : ''}
                  </option>
                ))}
              </select>
            </Field>
            {authors.length > 0 && (
              <Field label="Tác giả">
                <select className={INPUT} {...text('authorId')}>
                  <option value="">(Không ghi)</option>
                  {authors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Loại bài (cho Google)">
              <select className={INPUT} {...text('schemaType')}>
                <option value="NewsArticle">Tin tức</option>
                <option value="Article">Cẩm nang, kiến thức</option>
                <option value="BlogPosting">Chia sẻ, blog</option>
              </select>
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={f.isFeatured} disabled={readOnly} onChange={(e) => set('isFeatured', e.target.checked)} />
              <span>
                <strong>Bài nổi bật</strong>
                <span className="block text-xs text-muted-foreground">Ưu tiên lên đầu trang Tin tức và khối tin ở trang chủ.</span>
              </span>
            </label>
          </Card>

          {servingReady && serviceTopics && (
            <Card title="Trang dịch vụ" description="Đưa bài tới đúng trang dịch vụ, và ngừng hiện khi thông tin hết hạn.">
              <ServiceTopicPicker topics={serviceTopics} value={f.serviceTopicIds} onChange={(next) => set('serviceTopicIds', next)} disabled={readOnly} />
              <Field
                label="Hiển thị đến (giờ Việt Nam)"
                hint="Không bắt buộc. Dùng cho bài có thời hạn (khuyến mãi, lịch bay, quy định tạm thời). Sau thời điểm này bài không còn hiện ở trang dịch vụ; trang bài vẫn mở được và có ghi chú “thông tin đã hết hạn”."
              >
                <span className="flex flex-wrap gap-2">
                  <input type="datetime-local" className={cn(INPUT, 'min-w-0 flex-1 basis-48')} {...text('expiresAt')} />
                  {f.expiresAt && !readOnly && (
                    <button type="button" onClick={() => set('expiresAt', '')} className="h-11 shrink-0 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:bg-secondary">
                      Bỏ hạn
                    </button>
                  )}
                </span>
              </Field>
              {f.expiresAt && vnLocalToIso(f.expiresAt) && new Date(vnLocalToIso(f.expiresAt) as string) <= new Date() && (
                <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">Thời điểm này đã qua: bài sẽ không hiện ở trang dịch vụ.</p>
              )}
            </Card>
          )}

          <Card title="Ảnh bìa" description="Ảnh ngang, tối thiểu 1200×630 để đẹp khi chia sẻ.">
            <div className="relative aspect-[1200/630] overflow-hidden rounded-lg bg-muted">
              {coverPreview ? (
                // eslint-disable-next-line @next/next/no-img-element -- preview of a Library URL or site path
                <img src={optimizedSrc(coverPreview, 640)} alt="" className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-muted-foreground">
                  <ImageIcon className="size-8" />
                </div>
              )}
            </div>
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setPickingCover(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-1.5 text-sm font-semibold text-white">
                  <ImageIcon className="size-4" /> {coverPreview ? 'Đổi ảnh' : 'Chọn hoặc tải ảnh'}
                </button>
                {coverPreview && (
                  <button
                    type="button"
                    onClick={() => setF((prev) => ({ ...prev, featuredMediaId: '', coverImagePath: '', coverUrl: '' }))}
                    className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary"
                  >
                    Bỏ ảnh
                  </button>
                )}
              </div>
            )}
            {!readOnly && article && brandCovers && (
              <div className="space-y-1.5 rounded-lg bg-secondary/60 p-2.5 text-xs">
                <p className="font-medium text-foreground">Ảnh bìa thương hiệu (tự in tiêu đề bài lên mẫu)</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setF((prev) => ({ ...prev, coverImagePath: `/anh-bia/${article.id}/ban-tin.jpg`, featuredMediaId: '', coverUrl: '' }))}
                    className="rounded-md border border-border bg-card px-2 py-1 font-medium hover:bg-secondary"
                  >
                    Mẫu Bản tin
                  </button>
                  {brandCovers.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setF((prev) => ({ ...prev, coverImagePath: `/anh-bia/${article.id}/${c.key}.jpg`, featuredMediaId: '', coverUrl: '' }))}
                      className="rounded-md border border-border bg-card px-2 py-1 hover:bg-secondary"
                    >
                      Ảnh {c.place}
                    </button>
                  ))}
                </div>
                <p className="text-muted-foreground">Chỉ chọn ảnh đúng địa danh của bài. Thêm ảnh ở Nội dung trang → Ảnh bìa thương hiệu.</p>
              </div>
            )}
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Dùng ảnh có sẵn của website</summary>
              <input
                className={cn(INPUT, 'mt-1 font-mono text-xs')}
                value={f.coverImagePath}
                disabled={readOnly}
                placeholder="/images/tin-tuc/ten-anh.jpg"
                onChange={(e) => setF((prev) => ({ ...prev, coverImagePath: e.target.value, featuredMediaId: '', coverUrl: '' }))}
              />
            </details>
          </Card>
        </div>
      </div>
      {pickingCover && <LibraryDialog onPick={pickCover} onClose={() => setPickingCover(false)} />}
    </form>
  )
}
