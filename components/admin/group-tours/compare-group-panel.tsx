'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Award, Check, Layers, Plus, SkipForward, Unlink } from 'lucide-react'
import { compareGroupAction, type CompareGroupOp } from '@/app/admin/tour-ghep/actions'
import type { GroupPanelModel, GroupPanelTour } from '@/lib/group-tours/compare'

const INPUT = 'h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-70'
const BTN = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50'
const money = (v?: number) => (v ? `${v.toLocaleString('vi-VN')}đ` : 'Liên hệ')
const STATUS: Record<GroupPanelTour['status'], string> = { DRAFT: 'Nháp', PUBLISHED: 'Đang hiện', ARCHIVED: 'Lưu trữ' }

function TourLine({ t }: { t: GroupPanelTour }) {
  return (
    <span className="min-w-0">
      <Link href={`/admin/tour-ghep/${t.id}`} className="font-medium text-primary hover:underline">
        {t.name}
      </Link>
      <span className="ml-2 text-xs text-muted-foreground">
        {[t.code, STATUS[t.status], `từ ${money(t.priceFrom)}`].filter(Boolean).join(' · ')}
      </span>
    </span>
  )
}

/**
 * "Nhóm cùng hành trình" (bước D1, phương án B owner 14/12/2026): the system
 * suggests, a person presses Đồng ý or Bỏ qua. Only confirmed groups show on
 * the web. Saved on its own, apart from the tour form above.
 */
export function CompareGroupPanel({ tourId, model, readOnly }: { tourId: string; model: GroupPanelModel; readOnly: boolean }) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pick, setPick] = useState('')
  const [reason, setReason] = useState(model.recommendedReason ?? '')

  function run(op: CompareGroupOp, done: string) {
    setMessage(null)
    startTransition(async () => {
      const result = await compareGroupAction(op)
      setMessage(result.ok ? { ok: true, text: done } : { ok: false, text: result.message })
    })
  }

  const inGroup = Boolean(model.compareGroup)
  const recommendedElsewhere = model.members.find((m) => m.recommendedReason)

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Layers className="h-4 w-4 text-primary" />
        <h2 className="text-base font-semibold">Nhóm cùng hành trình</h2>
        <span className="text-xs text-muted-foreground">Các tour trong một nhóm được đặt cạnh nhau để khách so sánh trên trang tour.</span>
      </div>

      {inGroup ? (
        <div className="space-y-2">
          <p className="text-sm">
            Nhóm <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{model.compareGroup}</code>
            {model.members.length === 0 && <span className="ml-2 text-muted-foreground">chưa có tour nào khác</span>}
          </p>
          <ul className="space-y-1.5">
            {model.members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 text-sm">
                <TourLine t={m} />
                {m.recommendedReason && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Minh Việt khuyên chọn</span>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <button type="button" className={`${BTN} text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50`} disabled={pending} onClick={() => run({ op: 'leave', id: tourId }, 'Đã tách tour khỏi nhóm.')}>
              <Unlink className="h-4 w-4" /> Tách tour này khỏi nhóm
            </button>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Tour chưa ở nhóm nào.</p>
      )}

      {model.suggestions.length > 0 && (
        <div className="space-y-2 rounded-xl bg-sky-50 p-4 ring-1 ring-sky-200">
          <p className="text-sm font-semibold text-sky-900">Gợi ý gom nhóm ({model.suggestions.length})</p>
          <p className="text-xs text-sky-900/80">Cùng số ngày, cùng nơi khởi hành, trùng từ 60% điểm đến. Bấm Đồng ý nếu đúng là cùng hành trình, Bỏ qua nếu khác hẳn.</p>
          <ul className="space-y-3">
            {model.suggestions.map((s) => (
              <li key={s.id} className="rounded-lg bg-white p-3 text-sm ring-1 ring-sky-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TourLine t={s} />
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-900">trùng {s.overlapPercent}% điểm đến</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Chung: {s.shared.join(', ') || '—'}
                  {s.onlyHere.length > 0 && <> · Chỉ tour này: {s.onlyHere.join(', ')}</>}
                  {s.onlyThere.length > 0 && <> · Chỉ tour kia: {s.onlyThere.join(', ')}</>}
                </p>
                {!readOnly && (
                  <div className="mt-2 flex gap-2">
                    <button type="button" className={`${BTN} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={pending} onClick={() => run({ op: 'join', id: tourId, otherId: s.id }, 'Đã gom vào một nhóm.')}>
                      <Check className="h-4 w-4" /> Đồng ý
                    </button>
                    <button type="button" className={`${BTN} ring-1 ring-border hover:bg-muted`} disabled={pending} onClick={() => run({ op: 'skip', id: tourId, otherId: s.id }, 'Đã bỏ qua, sẽ không gợi ý lại cặp này.')}>
                      <SkipForward className="h-4 w-4" /> Bỏ qua
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!readOnly && model.candidates.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[280px] flex-1 space-y-1 text-sm">
            <span className="font-medium">Thêm tour vào nhóm bằng tay</span>
            <select className={INPUT} value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Chọn tour…</option>
              {model.candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {[c.code, c.name].filter(Boolean).join(' · ')}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={`${BTN} ring-1 ring-border hover:bg-muted`} disabled={pending || !pick} onClick={() => run({ op: 'join', id: tourId, otherId: pick }, 'Đã thêm vào nhóm.')}>
            <Plus className="h-4 w-4" /> Thêm
          </button>
        </div>
      )}

      {inGroup && (
        <div className="space-y-2 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <Award className="h-4 w-4" /> Minh Việt khuyên chọn
          </p>
          <p className="text-xs text-amber-900/80">
            Mỗi nhóm một tour, luôn kèm lý do hiện cho khách.
            {recommendedElsewhere && !model.recommendedReason && <> Đang gắn cho “{recommendedElsewhere.name}”, gắn cho tour này sẽ chuyển nhãn sang đây.</>}
          </p>
          <input
            className={INPUT}
            placeholder="VD Cân bằng giá và số điểm tham quan, không ghé điểm mua sắm"
            maxLength={160}
            value={reason}
            disabled={readOnly}
            onChange={(e) => setReason(e.target.value)}
          />
          {!readOnly && (
            <div className="flex gap-2">
              <button type="button" className={`${BTN} bg-amber-600 text-white hover:bg-amber-700`} disabled={pending || reason.trim().length < 5} onClick={() => run({ op: 'recommend', id: tourId, reason }, 'Đã gắn nhãn Minh Việt khuyên chọn.')}>
                {model.recommendedReason ? 'Lưu lý do' : 'Gắn nhãn cho tour này'}
              </button>
              {model.recommendedReason && (
                <button type="button" className={`${BTN} ring-1 ring-border hover:bg-muted`} disabled={pending} onClick={() => run({ op: 'recommend', id: tourId, reason: null }, 'Đã bỏ nhãn.')}>
                  Bỏ nhãn
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {message && <p className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{message.text}</p>}
    </section>
  )
}
