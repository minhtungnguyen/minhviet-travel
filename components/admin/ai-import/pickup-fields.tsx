'use client'

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { AiPickup } from '@/lib/ai-import/group-tours/ai-schema'
import { EMPTY_AI_PICKUP } from '@/lib/ai-import/group-tours/pickups'
import { PICKUP_ADJUST_LABELS, PICKUP_ADJUST_TYPES, PICKUP_KIND_LABELS, PICKUP_KINDS, PICKUP_TIME_LABELS, PICKUP_TIME_MODES } from '@/lib/group-tour-pickups/schema'

const FIELD = 'w-full min-w-0 rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-normal text-foreground outline-none focus:border-primary disabled:bg-secondary/40'
const LABEL = 'min-w-0 space-y-1 text-xs font-semibold text-muted-foreground'
const nullable = (text: string) => (text.trim() ? text : null)
const toMoney = (text: string) => {
  const digits = text.replace(/\D/g, '')
  return digits ? Number(digits) : null
}

type Change = (patch: Partial<AiPickup>) => void

function Text({ label, value, onChange, className, placeholder, list }: { label: string; value: string | null; onChange: (v: string) => void; className?: string; placeholder?: string; list?: string }) {
  return (
    <label className={`${LABEL} ${className ?? ''}`}>
      <span>{label}</span>
      <input className={FIELD} value={value ?? ''} placeholder={placeholder} list={list} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Money({ label, value, onChange, className, disabled }: { label: string; value: number | null; onChange: (v: number | null) => void; className?: string; disabled?: boolean }) {
  return (
    <label className={`${LABEL} ${className ?? ''}`}>
      <span>{label}</span>
      <input className={`${FIELD} text-right tabular-nums`} inputMode="numeric" disabled={disabled} value={value === null ? '' : value.toLocaleString('vi-VN')} onChange={(e) => onChange(toMoney(e.target.value))} />
    </label>
  )
}

function Select<T extends string>({ label, value, options, labels, onChange, className, disabled }: { label: string; value: T; options: readonly T[]; labels: Record<T, string>; onChange: (v: T) => void; className?: string; disabled?: boolean }) {
  return (
    <label className={`${LABEL} ${className ?? ''}`}>
      <span>{label}</span>
      <select className={FIELD} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {labels[o]}
          </option>
        ))}
      </select>
    </label>
  )
}

function Row({ p, index, last, change, move, remove }: { p: AiPickup; index: number; last: boolean; change: Change; move: (by: -1 | 1) => void; remove: () => void }) {
  const timed = p.timeMode === 'EXACT' || p.timeMode === 'APPROX'
  const full = p.priceAdult !== null
  const priced = !full && (p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT')
  const icon = 'rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30'
  return (
    <div className="space-y-2 rounded-lg border border-border bg-background p-3" data-testid={`ai-pickup-${index}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">Điểm đón {index + 1}</p>
        <div className="flex">
          <button type="button" className={icon} aria-label={`Chuyển điểm đón ${index + 1} lên`} disabled={index === 0} onClick={() => move(-1)}>
            <ArrowUp className="size-4" />
          </button>
          <button type="button" className={icon} aria-label={`Chuyển điểm đón ${index + 1} xuống`} disabled={last} onClick={() => move(1)}>
            <ArrowDown className="size-4" />
          </button>
          <button type="button" className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label={`Xóa điểm đón ${index + 1}`} onClick={remove}>
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-12">
        <Text label="Khu vực" className="lg:col-span-3" value={p.area} list="ai-pickup-areas" onChange={(v) => change({ area: v })} />
        <Text label="Chỗ đón" className="lg:col-span-5" value={p.place} placeholder="Để trống nếu chưa rõ" onChange={(v) => change({ place: nullable(v) })} />
        <Select label="Hình thức đón" className="lg:col-span-4" value={p.kind} options={PICKUP_KINDS} labels={PICKUP_KIND_LABELS} onChange={(kind) => change({ kind })} />

        <Select label="Kiểu giờ đón" className="lg:col-span-3" value={p.timeMode} options={PICKUP_TIME_MODES} labels={PICKUP_TIME_LABELS} onChange={(timeMode) => change({ timeMode })} />
        {timed && (
          <>
            <Text label="Giờ đón" className="lg:col-span-2" value={p.time} placeholder="05:30" onChange={(v) => change({ time: nullable(v) })} />
            <Text label="Đến (nếu có)" className="lg:col-span-2" value={p.timeTo} onChange={(v) => change({ timeTo: nullable(v) })} />
            <label className="flex items-end gap-2 pb-2 text-xs text-foreground lg:col-span-2">
              <input type="checkbox" checked={p.nightBefore} onChange={(e) => change({ nightBefore: e.target.checked })} /> Đêm trước
            </label>
          </>
        )}
        <Text label="Xe riêng (nếu nhiều đầu)" className={timed ? 'lg:col-span-3' : 'lg:col-span-9'} value={p.routeLabel} placeholder="Xe từ Hà Nội" onChange={(v) => change({ routeLabel: nullable(v) })} />

        <Money label="Giá trọn gói ở đây (đ)" className="lg:col-span-3" value={p.priceAdult} onChange={(priceAdult) => change({ priceAdult, ...(priceAdult === null ? { priceChild: null } : {}) })} />
        {full && <Money label="Trọn gói trẻ em (đ)" className="lg:col-span-3" value={p.priceChild} onChange={(priceChild) => change({ priceChild })} />}
        {full ? (
          <p className="self-end pb-2 text-xs text-muted-foreground lg:col-span-6">Máy so với giá tour rồi tự ra phụ thu hoặc giảm.</p>
        ) : (
          <Select label="So với giá tour" className="lg:col-span-3" value={p.adjustType} options={PICKUP_ADJUST_TYPES} labels={PICKUP_ADJUST_LABELS} onChange={(adjustType) => change({ adjustType })} />
        )}
        {priced && (
          <>
            <Select label="Tính theo" className="lg:col-span-2" value={p.adjustUnit} options={['PER_GUEST', 'PER_GROUP'] as const} labels={{ PER_GUEST: 'Mỗi khách', PER_GROUP: 'Cả nhóm' }} onChange={(adjustUnit) => change({ adjustUnit })} />
            <Money label="Số tiền (đ)" className="lg:col-span-2" value={p.amountAdult} onChange={(amountAdult) => change({ amountAdult })} />
            {p.adjustUnit === 'PER_GUEST' && <Money label="Trẻ em (đ)" className="lg:col-span-2" value={p.amountChild} onChange={(amountChild) => change({ amountChild })} />}
          </>
        )}

        <Text label="Câu trích nơi và giờ đón" className="sm:col-span-2 lg:col-span-6" value={p.quote} onChange={(v) => change({ quote: nullable(v) })} />
        <Text label="Câu trích số tiền" className="sm:col-span-2 lg:col-span-6" value={p.priceQuote} onChange={(v) => change({ priceQuote: nullable(v) })} />
        <Text label="Ghi chú hiện trên web" className="lg:col-span-6" value={p.note} onChange={(v) => change({ note: nullable(v) })} />
        <Text label="Trả khách (nếu khác nơi đón)" className="lg:col-span-6" value={p.dropoffNote} onChange={(v) => change({ dropoffNote: nullable(v) })} />
      </div>
    </div>
  )
}

/** "Điểm đón" in "Sửa bản nháp" (AI Import): same words and choices as the panel on the tour page. */
export function AiPickupFields({ value, onChange, areaNames = [] }: { value: AiPickup[]; onChange: (next: AiPickup[]) => void; areaNames?: string[] }) {
  return (
    <div className="space-y-2" data-testid="ai-pickups">
      <p className="text-sm font-bold text-foreground">Điểm đón khách</p>
      <p className="text-[11px] text-muted-foreground">Xếp theo thứ tự xe chạy. Ô nào file không ghi thì để trống, web tự ghi “Liên hệ Minh Việt Travel”.</p>
      <datalist id="ai-pickup-areas">
        {areaNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {value.map((p, i) => (
        <Row
          key={i}
          p={p}
          index={i}
          last={i === value.length - 1}
          change={(patch) => onChange(value.map((x, k) => (k === i ? { ...x, ...patch } : x)))}
          move={(by) => {
            const next = [...value]
            ;[next[i], next[i + by]] = [next[i + by], next[i]]
            onChange(next)
          }}
          remove={() => onChange(value.filter((_, k) => k !== i))}
        />
      ))}
      <button
        type="button"
        className="inline-flex items-center gap-1 text-xs font-semibold text-mv-journey-blue hover:underline"
        onClick={() => onChange([...value, { ...EMPTY_AI_PICKUP, adjustType: value.length ? 'CONTACT' : 'NONE' }])}
      >
        <Plus className="size-3.5" /> Thêm điểm đón
      </button>
    </div>
  )
}
