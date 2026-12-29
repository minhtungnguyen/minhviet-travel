'use client'

import { Check, Plus } from 'lucide-react'
import { SchemaField, type FieldErrors } from '@/components/admin/content-editor/schema-form'
import { DEFAULT_PROGRAM_TABS, programFit, programSchema, SAMPLE_PROGRAM_AUDIENCES, type ProgramContent } from '@/lib/custom-tour/sample-programs-content'
import { addTransport, hasTransport } from '@/lib/custom-tour/transport-text'
import { TRANSPORT_LABELS } from '@/lib/group-tours/derive'
import { cn } from '@/lib/utils'

type Field = Exclude<keyof ProgramContent, 'audiences' | 'referencePrice' | 'referencePriceNote'>
type Group = { id: string; title: string; hint?: string; columns?: boolean; fields: [Field, string][] }

const GROUPS: Group[] = [
  {
    id: 'thong-tin', title: 'Thông tin chung', columns: true,
    fields: [
      ['title', 'Tên chương trình'], ['subtitle', 'Dòng phụ dưới tên'], ['route', 'Tuyến điểm (vd: Hải Phòng – Cát Bà)'], ['region', 'Vùng'],
      ['duration', 'Thời lượng (vd: 2 ngày 1 đêm)'], ['days', 'Số ngày (dùng cho bộ lọc)'], ['departFrom', 'Khởi hành từ'], ['transport', 'Phương tiện'],
      ['stay', 'Lưu trú'], ['groupSize', 'Quy mô đoàn, vd: Nhóm doanh nghiệp 40 khách, Nhóm 3 gia đình (để trống được)'],
    ],
  },
  { id: 'gioi-thieu', title: 'Giới thiệu và chủ đề', fields: [['summary', 'Đoạn giới thiệu'], ['themes', 'Nhãn chủ đề, vd Team Building (tối đa 6)']] },
  { id: 'anh', title: 'Ảnh', hint: 'Chỉ dùng ảnh chụp đúng nơi trong chương trình, không lộ tên công ty khách.', fields: [['image', 'Ảnh bìa'], ['gallery', 'Ảnh trong trang chi tiết (tối đa 12)']] },
  { id: 'diem-nhan', title: 'Điểm nhấn', fields: [['highlights', 'Điểm nhấn (tối đa 6)']] },
  { id: 'lich-trinh', title: 'Lịch trình', hint: 'Ngày hay buổi nào đoàn được chọn 1 trong 2: thêm 2 đến 4 mục vào phần "Lựa chọn" của dòng đó. Không có thì để trống.', fields: [['itinerary', 'Ngày']] },
  { id: 'dich-vu', title: 'Dịch vụ và ghi chú', fields: [['includes', 'Bao gồm'], ['excludes', 'Không bao gồm'], ['options', 'Phương án cho cả chương trình (vd hai kịch bản gala)'], ['notes', 'Ghi chú']] },
]

const FIT_NOTE = {
  both: `Hiện ở cả ba tab "${DEFAULT_PROGRAM_TABS.family}", "${DEFAULT_PROGRAM_TABS.company}" và "${DEFAULT_PROGRAM_TABS.both}".`,
  family: `Chỉ hiện ở tab "${DEFAULT_PROGRAM_TABS.family}".`,
  company: `Chỉ hiện ở tab "${DEFAULT_PROGRAM_TABS.company}".`,
  other: `Chỉ hiện ở tab "${DEFAULT_PROGRAM_TABS.all}".`,
} as const
const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground disabled:opacity-60'

/** Every box of a programme: used by Tour đoàn thiết kế riêng and by the review page of AI Import (`review`: no photos, no price). */
export function ProgramFields({ value, onChange, errors, readOnly, clientName, onClientName, review = false, idPrefix = '' }: {
  value: ProgramContent
  onChange: (field: keyof ProgramContent, next: unknown) => void
  errors: FieldErrors
  readOnly: boolean
  clientName: string
  onClientName: (name: string) => void
  review?: boolean
  /** Keeps section links apart when several programmes are on one page. */
  idPrefix?: string
}) {
  const groups = review ? GROUPS.filter((g) => g.id !== 'anh') : GROUPS
  const audiencesError = errors.get('audiences')
  return (
    <>
      <nav aria-label="Các phần của chương trình" className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <a key={g.id} href={`#${idPrefix}${g.id}`} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:bg-secondary">{g.title}</a>
        ))}
      </nav>

      {groups.map((g) => (
        <section key={g.id} id={`${idPrefix}${g.id}`} className="scroll-mt-20 rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-semibold text-foreground">{g.title}</h2>
          {g.hint && <p className="mt-0.5 text-sm text-muted-foreground">{g.hint}</p>}
          <div className={cn('mt-4 space-y-4', g.columns && 'grid gap-4 space-y-0 sm:grid-cols-2')}>
            {g.fields.map(([field, label]) => (
              <SchemaField key={field} schema={programSchema.shape[field]} value={value[field]} onChange={(v) => onChange(field, v)} path={[field]} label={label} errors={errors} readOnly={readOnly} />
            ))}
          </div>
          {g.id === 'thong-tin' && (
            <div className="mt-4 space-y-4">
              {!readOnly && (
                <div role="group" aria-label="Thêm nhanh phương tiện">
                  <p className="mb-1.5 text-sm font-medium text-foreground">Thêm nhanh vào ô Phương tiện</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(TRANSPORT_LABELS).map((label) => (
                      <button key={label} type="button" disabled={hasTransport(value.transport, label)} onClick={() => onChange('transport', addTransport(value.transport, label))} className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-sm text-foreground hover:bg-secondary disabled:border-emerald-200 disabled:bg-emerald-50 disabled:text-emerald-800">
                        {hasTransport(value.transport, label) ? <Check className="size-3.5" /> : <Plus className="size-3.5" />} {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-foreground">Nhóm khách</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {SAMPLE_PROGRAM_AUDIENCES.map((a) => (
                    <label key={a} className="flex items-center gap-2 text-sm text-foreground">
                      <input type="checkbox" className="size-4" disabled={readOnly} checked={value.audiences.includes(a)} onChange={(e) => onChange('audiences', SAMPLE_PROGRAM_AUDIENCES.filter((x) => (x === a ? e.target.checked : value.audiences.includes(x))))} />
                      {a}
                    </label>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{FIT_NOTE[programFit(value.audiences)]}</p>
                {audiencesError && <p className="mt-1 text-xs text-destructive">Chọn ít nhất một nhóm khách.</p>}
              </fieldset>
              {!review && <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-foreground">
                  <span className="mb-1.5 block">Giá tham khảo, đồng/khách (để trống = web ghi &quot;Báo giá theo đoàn&quot;)</span>
                  <input
                    inputMode="numeric"
                    className={INPUT}
                    disabled={readOnly}
                    placeholder="vd 2.350.000"
                    value={value.referencePrice ? value.referencePrice.toLocaleString('vi-VN') : ''}
                    onChange={(e) => onChange('referencePrice', Number(e.target.value.replace(/\D/g, '').slice(0, 12)) || null)}
                  />
                  {errors.get('referencePrice') && <span className="mt-1 block text-xs font-normal text-destructive">{errors.get('referencePrice')}</span>}
                </label>
                <label className="block text-sm font-medium text-foreground">
                  <span className="mb-1.5 block">Ghi chú cạnh giá (vd: đoàn 40 khách, áp dụng năm 2027)</span>
                  <input className={INPUT} maxLength={120} disabled={readOnly} value={value.referencePriceNote ?? ''} onChange={(e) => onChange('referencePriceNote', e.target.value)} />
                </label>
              </div>}
              <label className="block rounded-lg border border-dashed border-border bg-secondary/40 p-3 text-sm font-medium text-foreground">
                <span className="mb-1.5 block">Khách thật (chỉ nội bộ xem, không bao giờ lên web)</span>
                <input className={INPUT} maxLength={200} disabled={readOnly} placeholder="vd tên công ty, ngày đi" value={clientName} onChange={(e) => onClientName(e.target.value)} />
              </label>
            </div>
          )}
        </section>
      ))}
    </>
  )
}
