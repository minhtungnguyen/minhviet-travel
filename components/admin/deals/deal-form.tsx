'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, CheckCircle2, ExternalLink, Tag } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { deleteDealAction, saveDealAction, unpublishDealAction, type DealIntent } from '@/app/admin/uu-dai/actions'
import { DEAL_GROUPS, DEAL_TONE_CLASSES, PARTNER_SEGMENTS, dealPath } from '@/lib/deals/deal-config'
import { partnerKind } from '@/lib/deals/partner-kind'
import { isoToVnLocal, parseLines, vnLocalToIso } from '@/lib/deals/deal-form-codec'
import { DEAL_TONES, type Deal, type DealGroup, type DealTone, type PartnerSegment } from '@/modules/content/schemas/deal.schema'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'
import { ArticleBodyEditor, isLibraryId } from '@/components/admin/content-editor/article-body-editor'
import { ImageUploadField } from '@/components/admin/content-editor/image-upload-field'
import type { BodyMediaInfo } from '@/components/admin/news/body-images-panel'
import { articleBodyIssues } from '@/lib/content/article-body-issues'
import { joinArticleBody, splitDealBody, type BodyEdit } from '@/lib/content/article-form-codec'
import { cn } from '@/lib/utils'
import { SeoAutoPreview } from '@/components/admin/seo/seo-auto-preview'
import { bodyLeadParagraphs, dealAutoSeo, vnDate } from '@/lib/seo/auto-seo'
import type { DealPrefill } from '@/lib/suppliers/documents/model'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary disabled:opacity-60'
const AREA = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-primary disabled:opacity-60'

const STATUS_LABEL: Record<ContentLifecycleStatus, string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  SCHEDULED: 'Hẹn giờ',
  PUBLISHED: 'Đang hiển thị',
  ARCHIVED: 'Lưu trữ',
}

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-sm font-medium text-foreground">{label}</span>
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

export type DealFormArticle = {
  id: string
  slug: string
  title: string
  excerpt: string | null
  body: ArticleBlock[]
  featuredMediaId: string | null
  coverImagePath: string | null
  /** URL of the current cover, from the Library or the site. */
  coverUrl: string | null
  isFeatured: boolean
  status: ContentLifecycleStatus
  updatedAt: string
}

/**
 * One promotion = one Content Hub article (category "Ưu đãi") + its deal
 * sticker. Plain-text fields on purpose: staff can paste from Zalo or a
 * supplier's message. The body and its photos use the same editor as Tin tức.
 */
export function DealForm({
  websiteId,
  categoryId,
  article,
  deal,
  bodyMedia,
  can,
  prefill,
}: {
  websiteId: string
  categoryId: string
  article?: DealFormArticle
  deal?: Deal | null
  /** URL and pixel size of the photos already in the body. */
  bodyMedia?: BodyMediaInfo
  can: { create: boolean; update: boolean; publish: boolean; delete: boolean }
  /** New deal started from a supplier promotion (Nhà cung cấp → Hồ sơ → "Tạo bài Ưu đãi"). */
  prefill?: DealPrefill | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const isLive = article?.status === 'PUBLISHED' || article?.status === 'SCHEDULED'
  const readOnly = article ? !can.update || (isLive && !can.publish) : !can.create
  const [body, setBody] = useState<BodyEdit>(() => splitDealBody(article?.body ?? []))
  const blocks = useMemo(() => joinArticleBody(body.text, body.kept, ''), [body])
  const bodyIssues = useMemo(() => articleBodyIssues(blocks), [blocks])

  const [f, setF] = useState({
    title: article?.title ?? prefill?.title ?? '',
    slug: article?.slug ?? '',
    excerpt: article?.excerpt ?? '',
    featuredMediaId: article?.featuredMediaId ?? '',
    coverImagePath: article?.featuredMediaId ? '' : article?.coverImagePath ?? '',
    coverUrl: article?.coverUrl ?? '',
    isFeatured: article?.isFeatured ?? false,
    group: (deal?.group ?? 'combo-le-tet') as DealGroup,
    badge: deal?.badge ?? '',
    tone: (deal?.tone ?? 'red') as DealTone,
    startsAt: deal ? isoToVnLocal(deal.startsAt) : prefill?.startsAt ?? '',
    endsAt: deal ? isoToVnLocal(deal.endsAt) : prefill?.endsAt ?? '',
    travelPeriod: deal?.travelPeriod ?? prefill?.travelPeriod ?? '',
    priceNote: deal?.priceNote ?? '',
    slotsNote: deal?.slotsNote ?? '',
    code: deal?.code ?? '',
    highlights: (deal?.highlights ?? []).join('\n'),
    conditions: (deal?.conditions ?? prefill?.conditions ?? []).join('\n'),
    ctaLabel: deal?.ctaLabel ?? '',
    ctaHref: deal?.ctaHref ?? '',
    isSample: deal?.isSample ?? false,
    // Brief item 14: "Ưu đãi tour Minh Việt" vs "Ưu đãi từ đối tác".
    // 09/12/2026: offers from outside split into "nhà cung cấp" and "đối tác".
    source: (deal?.partner ? (partnerKind(deal.partner) === 'nha-cung-cap' ? 'supplier' : 'partner') : 'minhviet') as 'minhviet' | 'supplier' | 'partner',
    partnerName: deal?.partner?.name ?? '',
    partnerLogo: deal?.partner?.logo ?? '',
    partnerWebsite: deal?.partner?.website ?? '',
    partnerSegment: (deal?.partner?.segment ?? 'doanh-nghiep-doan-the') as PartnerSegment,
    partnerAudience: deal?.partner?.audience ?? '',
    partnerHowToClaim: (deal?.partner?.howToClaim ?? []).join('\n'),
  })
  const isPartner = f.source !== 'minhviet'
  const who = f.source === 'supplier' ? 'nhà cung cấp' : 'đối tác'
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => {
    setSaved(null)
    setF((prev) => ({ ...prev, [key]: value }))
  }
  // Same formula as the public page (lib/seo/auto-seo.ts).
  const autoSeo = dealAutoSeo({
    title: f.title || 'Tiêu đề ưu đãi',
    excerpt: f.excerpt,
    travelPeriod: f.travelPeriod,
    endsOn: vnDate(vnLocalToIso(f.endsAt)),
    firstParagraphs: bodyLeadParagraphs(blocks),
  })
  const text = (key: keyof typeof f) => ({
    value: f[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
    disabled: readOnly,
  })

  const coverPreview = (f.featuredMediaId ? f.coverUrl : f.coverImagePath) || undefined
  function setCover(patch: { featuredMediaId?: string; coverImagePath?: string; coverUrl?: string }) {
    setSaved(null)
    setF((prev) => ({ ...prev, featuredMediaId: '', coverImagePath: '', coverUrl: '', ...patch }))
  }

  function submit(intent: DealIntent) {
    setError(null)
    const opt = (value: string) => value.trim() || undefined
    if (bodyIssues.length) return setError(`Nội dung bài chưa lưu được: ${bodyIssues[0]}`)
    const endsAt = vnLocalToIso(f.endsAt)
    if (!endsAt) {
      setError('Hãy chọn hạn chót của ưu đãi.')
      return
    }
    if (isPartner) {
      if (!f.partnerName.trim()) return setError(`Hãy nhập tên ${who}.`)
      if (!f.partnerAudience.trim()) return setError('Hãy ghi đối tượng áp dụng của ưu đãi.')
      if (!parseLines(f.partnerHowToClaim).length) return setError('Hãy ghi ít nhất một bước “Cách nhận ưu đãi”.')
      if (!parseLines(f.highlights).length) return setError('Hãy ghi quyền lợi cụ thể khách nhận được.')
      if (!parseLines(f.conditions).length) return setError(`Hãy ghi điều kiện áp dụng của ${who}.`)
    }
    const dealPayload = {
      // Partner offers are grouped by audience, not by the Minh Việt groups.
      group: isPartner ? 'khac' : f.group,
      badge: f.badge.trim(),
      tone: f.tone,
      startsAt: vnLocalToIso(f.startsAt),
      endsAt,
      travelPeriod: opt(f.travelPeriod),
      priceNote: opt(f.priceNote),
      slotsNote: opt(f.slotsNote),
      code: opt(f.code),
      highlights: parseLines(f.highlights),
      conditions: parseLines(f.conditions),
      ctaLabel: opt(f.ctaLabel),
      ctaHref: opt(f.ctaHref),
      isSample: f.isSample,
      partner: isPartner
        ? {
            kind: f.source === 'supplier' ? ('nha-cung-cap' as const) : ('doi-tac' as const),
            name: f.partnerName.trim(),
            logo: opt(f.partnerLogo),
            website: opt(f.partnerWebsite),
            segment: f.partnerSegment,
            audience: f.partnerAudience.trim(),
            howToClaim: parseLines(f.partnerHowToClaim),
          }
        : undefined,
    }
    const payload: Record<string, unknown> = {
      title: f.title.trim(),
      slug: opt(f.slug),
      excerpt: article ? f.excerpt.trim() || null : opt(f.excerpt),
      body: blocks,
      featuredMediaId: f.featuredMediaId || (article ? null : undefined),
      coverImagePath: f.featuredMediaId ? (article ? null : undefined) : opt(f.coverImagePath) ?? (article ? null : undefined),
      isFeatured: f.isFeatured,
      deal: dealPayload,
    }
    if (!article) {
      payload.websiteId = websiteId
      payload.locale = 'vi'
      payload.primaryCategoryId = categoryId
      payload.schemaType = 'Article'
    } else {
      payload.expectedUpdatedAt = article.updatedAt
    }
    startTransition(async () => {
      const result = await saveDealAction(article?.id ?? null, payload, intent)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setSaved(result.warning ?? (intent === 'publish' ? 'Đã đăng lên website.' : intent === 'review' ? 'Đã lưu và gửi duyệt.' : 'Đã lưu.'))
      if (!article && result.id) router.replace(`/admin/uu-dai/${result.id}`)
      else router.refresh()
    })
  }

  function unpublish() {
    if (!article) return
    startTransition(async () => {
      const result = await unpublishDealAction(article.id)
      if (!result.ok) setError(result.message)
      else {
        setSaved('Đã gỡ khỏi website (về bản nháp).')
        router.refresh()
      }
    })
  }

  function remove() {
    if (!article || !window.confirm('Xoá ưu đãi này? Bài mất khỏi web ngay, khôi phục được trong Thùng rác.')) return
    startTransition(async () => {
      const result = await deleteDealAction(article.id)
      if (!result.ok) setError(result.message)
      else router.replace('/admin/uu-dai')
    })
  }

  const tone = DEAL_TONE_CLASSES[f.tone]

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        submit('draft')
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/uu-dai" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Danh sách ưu đãi
        </Link>
        {article && (
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded-full bg-muted px-3 py-1 font-medium">{STATUS_LABEL[article.status]}</span>
            {article.status === 'PUBLISHED' && (
              <a href={dealPath(article.slug)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                Xem trên website <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {readOnly && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {isLive ? 'Ưu đãi đang hiển thị: chỉ người có quyền đăng bài mới sửa được.' : 'Tài khoản của bạn chỉ có quyền xem.'}
        </p>
      )}
      {f.isSample && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Đây là <strong>ưu đãi mẫu</strong>. Thay nội dung bằng chương trình thật rồi bỏ chọn “Nội dung mẫu” trước khi đăng.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card title="Bài viết" description="Tiêu đề, mô tả ngắn và nội dung chi tiết của ưu đãi.">
            <Field label="Tiêu đề *">
              <input className={INPUT} required maxLength={300} {...text('title')} placeholder="VD: Combo Tết Phú Quốc 3 đêm, tặng 1 bữa tối hải sản" />
            </Field>
            <Field label="Đường dẫn (slug)" hint="Để trống để tự tạo từ tiêu đề. Chỉ chữ thường không dấu và dấu gạch ngang.">
              <input className={INPUT} {...text('slug')} placeholder="combo-tet-phu-quoc" />
            </Field>
            <Field label="Mô tả ngắn" hint="Hiện trên thẻ ưu đãi và khi chia sẻ Facebook/Zalo. Tối đa 500 ký tự.">
              <textarea className={AREA} rows={3} maxLength={500} {...text('excerpt')} />
            </Field>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">Nội dung chi tiết</span>
              <ArticleBodyEditor
                value={body}
                onChange={(next) => {
                  setSaved(null)
                  setBody(next)
                }}
                initialMedia={bodyMedia}
                issues={bodyIssues}
                readOnly={readOnly}
                onError={setError}
                rows={12}
              />
            </div>
          </Card>

          <Card title="SEO trên Google (tự động)" description="Không cần điền gì: tiêu đề và mô tả Google được tự viết từ tiêu đề, mô tả ngắn, thời gian áp dụng và đoạn đầu bài.">
            <SeoAutoPreview path={dealPath(f.slug || article?.slug || 'duong-dan')} autoTitle={autoSeo.title} autoDescription={autoSeo.description} manualTitle="" manualDescription="" />
          </Card>

          <Card title="Loại ưu đãi: ai cung cấp" description="Trang Ưu đãi chia ba khối và có tab lọc riêng, để khách biết rõ bên nào cung cấp.">
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Loại ưu đãi">
              {(
                [
                  { key: 'minhviet', title: 'Ưu đãi tour Minh Việt', text: 'Chương trình do Minh Việt Travel tổ chức và giữ chỗ.' },
                  { key: 'supplier', title: 'Ưu đãi từ nhà cung cấp', text: 'Hãng bay, khách sạn, khu vui chơi, bảo hiểm, du thuyền… nơi Minh Việt bán dịch vụ.' },
                  { key: 'partner', title: 'Ưu đãi từ đối tác', text: 'Doanh nghiệp ngành khác tặng voucher cho khách Minh Việt. Chỉ đăng khi đối tác đã xác nhận.' },
                ] as const
              ).map((o) => (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={f.source === o.key}
                  disabled={readOnly}
                  onClick={() => set('source', o.key)}
                  className={cn('rounded-lg border p-3.5 text-left text-sm transition', f.source === o.key ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/40')}
                >
                  <span className="block font-semibold text-foreground">{o.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{o.text}</span>
                </button>
              ))}
            </div>
            {isPartner && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`Tên ${who} *`} hint={`Đúng tên ${who} muốn hiển thị.`}>
                  <input className={INPUT} maxLength={120} {...text('partnerName')} placeholder={f.source === 'supplier' ? 'VD: Shenzhen Airlines (ZH)' : 'VD: Học viện HPM'} />
                </Field>
                <Field label="Nhóm khách áp dụng *">
                  <select className={INPUT} {...text('partnerSegment')}>
                    {PARTNER_SEGMENTS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Đối tượng áp dụng *" hint="VD: “Doanh nghiệp đặt tour đoàn từ 20 khách”." className="sm:col-span-2">
                  <input className={INPUT} maxLength={200} {...text('partnerAudience')} />
                </Field>
                <ImageUploadField
                  label={`Logo ${who}`}
                  hint="Chỉ dùng khi đã được phép. Để trống: hiện chữ viết tắt."
                  src={f.partnerLogo}
                  readOnly={readOnly}
                  layout="row"
                  onPick={(image) => set('partnerLogo', image.url)}
                  onClear={() => set('partnerLogo', '')}
                  onPath={(path) => set('partnerLogo', path)}
                  pathPlaceholder="/images/doi-tac/ten-logo.png"
                />
                <Field label={`Website / trang của ${who}`}>
                  <input className={INPUT} {...text('partnerWebsite')} placeholder="https://..." />
                </Field>
                <Field label="Cách nhận ưu đãi *" hint="Mỗi dòng một bước, tối đa 6 bước." className="sm:col-span-2">
                  <textarea className={AREA} rows={3} {...text('partnerHowToClaim')} placeholder={'Nhắn Zalo Minh Việt Travel, báo tên ưu đãi\nNhận mã/quà tại đối tác khi xuất trình xác nhận'} />
                </Field>
              </div>
            )}
          </Card>

          <Card title="Thông tin ưu đãi" description="Nhãn lớn trên ảnh, hạn chót và điều kiện. Hết hạn chót, ưu đãi tự chuyển sang mục “Đã kết thúc”.">
            <div className="grid gap-4 sm:grid-cols-2">
              {!isPartner && (
              <Field label="Nhóm ưu đãi *">
                <select className={INPUT} {...text('group')}>
                  {DEAL_GROUPS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </Field>
              )}
              <Field label="Nhãn ưu đãi *" hint="Ngắn gọn: “Giảm 15%”, “Tặng 1 đêm”, “Mua 4 tặng 1”.">
                <input className={INPUT} required maxLength={40} {...text('badge')} />
              </Field>
              <Field label="Bắt đầu (giờ Việt Nam)" hint="Để trống nếu áp dụng ngay.">
                <input type="datetime-local" className={INPUT} {...text('startsAt')} />
              </Field>
              <Field label="Hạn chót (giờ Việt Nam) *">
                <input type="datetime-local" className={INPUT} required {...text('endsAt')} />
              </Field>
              <Field label="Thời gian áp dụng / khởi hành">
                <input className={INPUT} maxLength={120} {...text('travelPeriod')} placeholder="Khởi hành 01/12/2026 – 28/02/2027" />
              </Field>
              <Field label="Ghi chú giá" hint="Không bắt buộc. VD: “Từ 2.990.000đ/khách”, “Báo giá theo đoàn”.">
                <input className={INPUT} maxLength={80} {...text('priceNote')} />
              </Field>
              <Field label="Số lượng còn lại" hint="Chỉ ghi khi đúng thực tế.">
                <input className={INPUT} maxLength={60} {...text('slotsNote')} placeholder="Còn 12 suất" />
              </Field>
              <Field label="Mã ưu đãi">
                <input className={INPUT} maxLength={30} {...text('code')} placeholder="MVTET27" />
              </Field>
            </div>
            <div>
              <span className="text-sm font-medium text-foreground">Màu nhãn</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {DEAL_TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={readOnly}
                    onClick={() => set('tone', t)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg bg-gradient-to-br px-3 py-1.5 text-sm font-bold text-white',
                      DEAL_TONE_CLASSES[t].badge,
                      f.tone === t ? 'ring-2 ring-offset-2 ring-foreground' : 'opacity-70',
                    )}
                  >
                    {DEAL_TONE_CLASSES[t].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={isPartner ? 'Quyền lợi cụ thể *' : 'Khách nhận được'} hint={isPartner ? `Mỗi dòng một quyền lợi, đúng như ${who} xác nhận.` : 'Mỗi dòng một ý: quà tặng, dịch vụ kèm.'}>
                <textarea className={AREA} rows={5} {...text('highlights')} />
              </Field>
              <Field label={isPartner ? 'Điều kiện áp dụng *' : 'Điều kiện áp dụng'} hint="Mỗi dòng một điều kiện.">
                <textarea className={AREA} rows={5} {...text('conditions')} />
              </Field>
              <Field label="Chữ trên nút" hint={isPartner ? 'Mặc định: “Nhận ưu đãi”. Có thể dùng “Xem chi tiết”.' : 'Mặc định: “Giữ chỗ ngay”.'}>
                <input className={INPUT} maxLength={40} {...text('ctaLabel')} />
              </Field>
              <Field label="Link của nút" hint="Mặc định: nhóm Zalo trong Cài đặt trang. Có thể dùng link Zalo, tel:0934368132 hoặc trang trong website.">
                <input className={INPUT} {...text('ctaHref')} placeholder="https://zalo.me/..." />
              </Field>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card
            title={isPartner ? 'Ảnh bìa / ảnh voucher' : 'Ảnh bìa'}
            description={isPartner ? 'Ảnh voucher hiện nguyên vẹn trên trang ưu đãi, không bị cắt chữ.' : 'Nên dùng ảnh ngang, tối thiểu 1200×750. Để trống: dùng ảnh mặc định của trang Ưu đãi.'}
          >
            <ImageUploadField
              label="Ảnh bìa"
              hideLabel
              src={coverPreview ?? ''}
              readOnly={readOnly}
              fit={isPartner ? 'contain' : 'cover'}
              previewClassName={isPartner ? 'aspect-[4/3]' : 'aspect-[16/10]'}
              overlay={
                f.badge && (
                  <span className={cn('absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-gradient-to-br px-2.5 py-1.5 text-sm font-extrabold text-white', tone.badge)}>
                    <Tag className="size-3.5" />
                    {f.badge}
                  </span>
                )
              }
              onPick={(image) => {
                if (!isLibraryId(image.id)) return setError('Ảnh đã tải lên nhưng chưa vào được Thư viện ảnh. Hãy thử lại hoặc chọn ảnh khác.')
                setCover({ featuredMediaId: image.id, coverUrl: image.url })
              }}
              onClear={() => setCover({})}
              path={f.coverImagePath}
              onPath={(path) => setCover({ coverImagePath: path })}
              pathPlaceholder="/images/combo/phu-quoc.jpg"
            />
          </Card>

          <Card title="Hiển thị">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={f.isFeatured} disabled={readOnly} onChange={(e) => set('isFeatured', e.target.checked)} />
              <span>
                <strong>Nổi bật</strong>
                <span className="block text-xs text-muted-foreground">Hiện khung lớn ở đầu trang Ưu đãi.</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={f.isSample} disabled={readOnly} onChange={(e) => set('isSample', e.target.checked)} />
              <span>
                <strong>Nội dung mẫu</strong>
                <span className="block text-xs text-muted-foreground">Hiện nhãn “Nội dung mẫu” và không cho Google lập chỉ mục.</span>
              </span>
            </label>
          </Card>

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

          {!readOnly && (
            <div className="flex flex-col gap-2">
              {can.publish ? (
                <MVButton type="button" onClick={() => submit('publish')} loading={pending}>
                  {isLive ? 'Lưu và cập nhật website' : 'Lưu và đăng lên website'}
                </MVButton>
              ) : (
                <MVButton type="button" onClick={() => submit('review')} loading={pending}>
                  Lưu và gửi duyệt
                </MVButton>
              )}
              {!isLive && (
                <MVButton type="submit" variant="outline" loading={pending}>
                  Lưu nháp
                </MVButton>
              )}
              {isLive && can.publish && (
                <MVButton type="button" variant="outline" onClick={unpublish} loading={pending}>
                  Gỡ khỏi website
                </MVButton>
              )}
              {article && can.delete && (
                <button type="button" onClick={remove} className="mt-2 text-sm text-red-600 hover:underline">
                  Xoá ưu đãi
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </form>
  )
}
