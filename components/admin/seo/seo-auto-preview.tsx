'use client'

import { Sparkles, PenLine, AlertTriangle } from 'lucide-react'
import { SEO_BRAND, SEO_DESCRIPTION_MAX, SEO_SITE_DOMAIN, SEO_TITLE_MAX, foldText } from '@/lib/seo/meta-text'

/**
 * Bản xem trước kết quả Google ngay dưới hai ô "Tiêu đề SEO" / "Mô tả SEO"
 * (owner 20/12/2026). Ô trống → hiện đúng chữ hệ thống tự sinh khi đăng
 * (cùng hàm với trang công khai, lib/seo/auto-seo.ts); ô có chữ → chữ đó.
 * Nút "Chép vào ô để sửa" chỉ là tiện ích, không bắt buộc: để trống vẫn chuẩn.
 */
export function SeoAutoPreview({
  path,
  autoTitle,
  autoDescription,
  manualTitle,
  manualDescription,
  onUseTitle,
  onUseDescription,
  disabled,
}: {
  path: string
  autoTitle: string
  autoDescription: string
  manualTitle: string
  manualDescription: string
  onUseTitle?: (value: string) => void
  onUseDescription?: (value: string) => void
  disabled?: boolean
}) {
  const title = manualTitle.trim() || autoTitle
  const description = manualDescription.trim() || autoDescription
  const titleIsAuto = !manualTitle.trim()
  const descriptionIsAuto = !manualDescription.trim()
  const titleLen = Array.from(title).length
  const descLen = Array.from(description).length

  const warnings: string[] = []
  if (!titleIsAuto && titleLen > SEO_TITLE_MAX) warnings.push(`Tiêu đề nhập tay dài ${titleLen} ký tự, Google sẽ cắt bớt (nên ≤ ${SEO_TITLE_MAX}).`)
  if (!titleIsAuto && !foldText(title).includes(foldText(SEO_BRAND))) warnings.push(`Tiêu đề nhập tay chưa có "${SEO_BRAND}". Xóa ô để hệ thống tự thêm.`)
  if (!descriptionIsAuto && descLen > SEO_DESCRIPTION_MAX) warnings.push(`Mô tả nhập tay dài ${descLen} ký tự (nên ≤ ${SEO_DESCRIPTION_MAX}).`)
  if (!descriptionIsAuto && descLen < 70) warnings.push('Mô tả nhập tay hơi ngắn, nên 120 đến 160 ký tự.')

  const crumbs = path.split('/').filter(Boolean).join(' › ')

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-sky-300 bg-sky-50/60 p-4" data-testid="seo-auto-preview">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-900">
        <Sparkles className="size-4" aria-hidden />
        Xem trước trên Google
        <span className="font-normal text-sky-800">Ô để trống thì hệ thống tự viết theo công thức, không cần điền tay.</span>
      </div>
      <div className="rounded-lg bg-white p-3 shadow-sm">
        <p className="truncate text-xs text-emerald-800">
          {SEO_SITE_DOMAIN}
          {crumbs ? ` › ${crumbs}` : ''}
        </p>
        <p className="mt-0.5 text-lg leading-snug text-[#1a0dab]">{title}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{description || 'Chưa đủ nội dung để tự viết mô tả: hãy điền Tóm tắt.'}</p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <SourceChip auto={titleIsAuto} label="Tiêu đề" count={titleLen} max={SEO_TITLE_MAX} />
        <SourceChip auto={descriptionIsAuto} label="Mô tả" count={descLen} max={SEO_DESCRIPTION_MAX} />
        {titleIsAuto && onUseTitle && !disabled && (
          <button type="button" className="rounded-full border border-sky-300 bg-white px-3 py-1 font-medium text-sky-900 hover:bg-sky-100" onClick={() => onUseTitle(autoTitle)}>
            Chép tiêu đề vào ô để sửa
          </button>
        )}
        {descriptionIsAuto && onUseDescription && !disabled && autoDescription && (
          <button type="button" className="rounded-full border border-sky-300 bg-white px-3 py-1 font-medium text-sky-900 hover:bg-sky-100" onClick={() => onUseDescription(autoDescription)}>
            Chép mô tả vào ô để sửa
          </button>
        )}
      </div>
      {warnings.length > 0 && (
        <ul className="space-y-1 text-xs text-amber-800">
          {warnings.map((w) => (
            <li key={w} className="flex gap-1.5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {w}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SourceChip({ auto, label, count, max }: { auto: boolean; label: string; count: number; max: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${auto ? 'bg-sky-100 text-sky-900' : 'bg-violet-100 text-violet-900'}`}>
      {auto ? <Sparkles className="size-3" aria-hidden /> : <PenLine className="size-3" aria-hidden />}
      {label}: {auto ? 'tự sinh' : 'nhập tay'} · {count}/{max}
    </span>
  )
}
