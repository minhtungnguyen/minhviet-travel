'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { AlertTriangle, BedDouble, Building2, CheckCircle2, ExternalLink, Globe, PenLine, ShieldCheck, Sparkles, XCircle } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { REASON_MIN } from '@/lib/pipelines/evaluate'
import { flagKey, type AiImportJob } from '@/lib/ai-import/job-model'
import { AI_ITEM_STATUS_LABEL, type AiImportItem } from '@/lib/ai-import/item-model'
import { countFlags, flagKind, isTickable, type FlagKind } from '@/lib/ai-import/group-tours/checks'
import type { AiHotel } from '@/lib/ai-import/hotels/ai-schema'
import type { HotelFlag, HotelRawItem } from '@/lib/ai-import/hotels/checks'
import { hotelGate, type HotelDecision } from '@/lib/ai-import/hotels/decide'
import { FIELD_GROUP_LABELS, type FieldCompare, type FieldGroup } from '@/lib/ai-import/hotels/fields'
import { PROPERTY_TYPE_LABELS, ROOM_VIEW_LABELS, roomSizeLabel } from '@/lib/showroom/hotel-spec'
import { importHotelAction, rejectHotelAction, saveHotelReviewAction, type SupplierChoice } from '@/app/admin/nhap-ai/hotel-actions'
import type { AiImportActionResult } from '@/app/admin/nhap-ai/actions'
import { cn } from '@/lib/utils'

/**
 * Màn duyệt Nhập bằng AI cho Khách sạn & Resort (owner "đồng ý cả 4", 15/12/2026):
 *  1. link trang web chính thức đã đọc (hoặc lý do không đọc được);
 *  2. khách sạn đã có: ô trống được tích sẵn, ô khác nhau hiện hai bên để anh chị tích;
 *  3. nhà cung cấp khớp theo bên ký hợp đồng, xác nhận hoặc tạo mới;
 *  4. lời giới thiệu AI viết có nhãn "AI viết, cần duyệt" và không tích sẵn khi khách sạn đã có.
 * Ảnh và nút Đăng luôn ở Admin → Khách sạn.
 */

export type HotelReviewItem = {
  index: number
  raw: HotelRawItem
  ai: AiHotel | null
  /** Hotel compared with (chosen in the page or found by name). */
  target: { id: string; name: string; status: string } | null
  compareNew: FieldCompare[]
  compareTarget: FieldCompare[] | null
  item: AiImportItem | null
}

export type HotelReviewRights = {
  editable: boolean
  /** Migration 0055 is on the server. */
  ready: boolean
  blockedSelf: boolean
  canWriteHotel: boolean
  canEditLive: boolean
  canPickSupplier: boolean
  canCreateSupplier: boolean
}

type Props = {
  job: AiImportJob
  items: HotelReviewItem[]
  hotelOptions: { id: string; name: string; status: string; hasSupplier: boolean }[]
  areas: { id: string; name: string; region?: string }[]
  suppliers: { id: string; code: string; name: string }[]
  rights: HotelReviewRights
  pending: boolean
  run: (action: () => Promise<AiImportActionResult>) => void
  onFind: (q: string) => void
}

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'
const LEVEL_STYLE: Record<HotelFlag['level'], string> = {
  red: 'border-red-200 bg-red-50 text-red-800',
  yellow: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
}
const KIND_BADGE: Partial<Record<FlagKind, { label: string; className: string }>> = {
  leak: { label: 'Phải sửa', className: 'bg-red-600 text-white' },
  wrong: { label: 'Có thể sai', className: 'bg-red-100 text-red-800' },
  missing: { label: 'Thiếu trong file', className: 'bg-amber-200 text-amber-950' },
}
const STATE_LABEL: Record<FieldCompare['state'], { label: string; className: string }> = {
  empty: { label: 'Ô đang trống', className: 'bg-emerald-100 text-emerald-800' },
  differs: { label: 'Khác dữ liệu đang có', className: 'bg-amber-100 text-amber-900' },
  same: { label: 'Giống', className: 'bg-secondary text-muted-foreground' },
  nothing: { label: 'AI không thấy', className: 'bg-secondary text-muted-foreground' },
}
const GROUPS: FieldGroup[] = ['general', 'rooms', 'dining', 'policies', 'meetings', 'texts']
const dmy = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso ?? '')

function Section({ title, children, icon }: { title: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  )
}

function FlagList({ flags, acked, editable, onToggle, showHotel }: { flags: HotelFlag[]; acked: Set<string>; editable: boolean; onToggle: (key: string) => void; showHotel: boolean }) {
  if (!flags.length) return <p className="text-sm text-emerald-700">Không có cờ nào.</p>
  return (
    <ul className="space-y-2">
      {flags.map((f) => {
        const key = flagKey(f)
        const kind = flagKind(f)
        return (
          <li key={key} className={cn('flex items-start gap-3 rounded-lg border p-2.5 text-sm', LEVEL_STYLE[f.level])}>
            {isTickable(f) ? (
              <input type="checkbox" className="mt-1 size-4" disabled={!editable} checked={acked.has(key)} onChange={() => onToggle(key)} aria-label="Đã đối chiếu" />
            ) : (
              <span className="mt-0.5 w-4 text-center text-xs">{kind === 'leak' ? '⛔' : kind === 'missing' ? '○' : 'ⓘ'}</span>
            )}
            <span>
              {KIND_BADGE[kind] && <span className={cn('mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', KIND_BADGE[kind]!.className)}>{KIND_BADGE[kind]!.label}</span>}
              {showHotel && f.tour !== null && <b>KS {f.tour + 1} · </b>}
              <b>{f.field}:</b> {f.message}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function RoomsTable({ ai, raw, onFind }: { ai: AiHotel | null; raw: HotelRawItem; onFind: (q: string) => void }) {
  const rooms = raw.draft.spec.rooms
  if (!rooms.length) return <p className="text-sm text-muted-foreground">File không có hạng phòng.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="py-2 pr-3">Hạng phòng</th>
            <th className="py-2 pr-3">Diện tích</th>
            <th className="py-2 pr-3">Giường · sức chứa</th>
            <th className="py-2 pr-3">Đặc điểm</th>
            <th className="py-2">Câu trích</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rooms.map((r, i) => {
            const quote = ai?.rooms[i]?.quote
            return (
              <tr key={`${r.name}-${i}`} className="align-top">
                <td className="py-2 pr-3 font-semibold">
                  {r.name}
                  {r.count ? <span className="block text-xs font-normal text-muted-foreground">{r.count} phòng</span> : null}
                </td>
                <td className="whitespace-nowrap py-2 pr-3">{roomSizeLabel(r) ?? '—'}</td>
                <td className="py-2 pr-3 text-xs">{[r.beds, ...r.occupancy].filter(Boolean).join(' · ') || '—'}</td>
                <td className="py-2 pr-3 text-xs">{[r.view && ROOM_VIEW_LABELS[r.view], r.balcony && 'Ban công', r.bathtub && 'Bồn tắm', r.extraBed && 'Kê thêm giường', r.connecting && 'Phòng thông nhau'].filter(Boolean).join(', ') || '—'}</td>
                <td className="py-2 text-xs text-muted-foreground">
                  {quote ? (
                    <button type="button" onClick={() => onFind(quote)} className="text-left hover:text-mv-journey-blue hover:underline">
                      “{quote}”
                    </button>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function FieldTable({ rows, keys, onToggle, fill, flagsByKey, disabled }: { rows: FieldCompare[]; keys: Set<string>; onToggle: (key: string) => void; fill: boolean; flagsByKey: Map<string, HotelFlag[]>; disabled: boolean }) {
  return (
    <div className="space-y-3">
      {GROUPS.map((group) => {
        const list = rows.filter((r) => r.group === group && r.state !== 'nothing')
        if (!list.length) return null
        return (
          <div key={group} className="rounded-lg border border-border">
            <p className={cn('rounded-t-lg px-3 py-1.5 text-xs font-bold uppercase', group === 'texts' ? 'bg-violet-50 text-violet-900' : 'bg-secondary/60 text-muted-foreground')}>{FIELD_GROUP_LABELS[group]}</p>
            <ul className="divide-y divide-border">
              {list.map((row) => {
                const flags = flagsByKey.get(row.key) ?? []
                const red = flags.some((f) => f.level === 'red')
                return (
                  <li key={row.key} className={cn('grid gap-2 px-3 py-2 text-sm', fill ? 'sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)_minmax(0,1fr)]' : 'sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]')}>
                    <label className="flex items-start gap-2 font-semibold">
                      <input type="checkbox" className="mt-0.5 size-4" disabled={disabled || row.state === 'same'} checked={keys.has(row.key)} onChange={() => onToggle(row.key)} aria-label={`Ghi ô ${row.label}`} />
                      <span>
                        {row.label}
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          {fill && <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold', STATE_LABEL[row.state].className)}>{STATE_LABEL[row.state].label}</span>}
                          {row.aiWritten && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800">AI viết, cần duyệt</span>}
                          {flags.length > 0 && <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold', red ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900')}>{flags.length} cờ</span>}
                        </span>
                      </span>
                    </label>
                    {fill && <p className="text-muted-foreground"><span className="text-[11px] uppercase">Đang có: </span>{row.current}</p>}
                    <p className={cn(row.state === 'differs' && 'font-medium text-foreground')}>
                      <span className="text-[11px] uppercase text-muted-foreground">AI: </span>
                      {row.proposed}
                    </p>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

function ImportedHotel({ item }: { item: AiImportItem }) {
  const v = item.verification
  return (
    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        <CheckCircle2 className="size-5" /> {item.writeMode === 'fill_existing' ? 'Đã điền vào khách sạn có sẵn' : 'Đã tạo khách sạn NHÁP'}
        {item.targetShowroomItemId && (
          <Link href={`/admin/showroom/${item.targetShowroomItemId}`} className="inline-flex items-center gap-1 underline">
            Mở khách sạn <ExternalLink className="size-3.5" />
          </Link>
        )}
      </p>
      <p>Còn phải làm: chọn 6–20 ảnh, đọc lại phần “AI viết”, rồi bấm Đăng trong Admin → Khách sạn.</p>
      {v && (
        <p className={v.ok ? 'text-emerald-800' : 'font-semibold text-red-700'}>
          Kiểm tra sau nhập: {v.ok ? `khớp ${v.checked} ô` : `${v.mismatches.length} chỗ lệch`}
          {!v.ok && (
            <span className="block font-normal">
              {v.mismatches.slice(0, 5).map((m) => `${m.field}: duyệt "${m.expected}", đã lưu "${m.got}"`).join(' · ')}
            </span>
          )}
        </p>
      )}
    </div>
  )
}

function defaultSupplier(raw: HotelRawItem, rights: HotelReviewRights): SupplierChoice {
  if (raw.supplierHits.length && rights.canPickSupplier) return { kind: 'existing', id: raw.supplierHits[0].id }
  if (raw.supplierProposal && rights.canCreateSupplier) return { kind: 'new', ...raw.supplierProposal }
  return { kind: 'none' }
}

function SupplierBox({ raw, value, onChange, suppliers, rights, disabled, targetHasSupplier }: { raw: HotelRawItem; value: SupplierChoice; onChange: (v: SupplierChoice) => void; suppliers: Props['suppliers']; rights: HotelReviewRights; disabled: boolean; targetHasSupplier: boolean }) {
  const party = raw.meta.contractParty
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <Building2 className="size-4 text-mv-journey-blue" /> Nhà cung cấp chính
      </p>
      <p className="text-xs text-muted-foreground">
        {party ? <>Bên ký trong file: <b className="text-foreground">{party.name}</b>{party.taxCode ? ` (MST ${party.taxCode})` : ''}.</> : 'File không ghi bên ký hợp đồng.'}{' '}
        {raw.supplierHits.length > 0 && `Khớp: ${raw.supplierHits.map((h) => `${h.label} (${h.reason === 'tax_code' ? 'trùng mã số thuế' : 'giống tên'})`).join(', ')}.`}
      </p>
      {targetHasSupplier ? (
        <p className="text-xs">Khách sạn đã có nhà cung cấp chính và mã nội bộ: giữ nguyên.</p>
      ) : !rights.canPickSupplier ? (
        <p className="text-xs">Bạn chưa có quyền chọn nhà cung cấp: khách sạn được nhập chưa có nhà cung cấp, người có quyền gắn sau.</p>
      ) : (
        <div className="space-y-2">
          <select
            className={FIELD}
            disabled={disabled}
            value={value.kind === 'existing' ? value.id : value.kind}
            onChange={(e) => {
              const v = e.target.value
              if (v === 'none') onChange({ kind: 'none' })
              else if (v === 'new' && raw.supplierProposal) onChange({ kind: 'new', ...raw.supplierProposal })
              else onChange({ kind: 'existing', id: v })
            }}
          >
            <option value="none">— Chưa gắn nhà cung cấp —</option>
            {raw.supplierProposal && rights.canCreateSupplier && <option value="new">+ Tạo nhà cung cấp mới từ hợp đồng</option>}
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
          {value.kind === 'new' && (
            <div className="grid gap-2 sm:grid-cols-4">
              <label className="space-y-1 text-xs">
                <span className="font-semibold">Ký hiệu</span>
                <input className={FIELD} disabled={disabled} value={value.code} onChange={(e) => onChange({ ...value, code: e.target.value.toUpperCase() })} />
              </label>
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-semibold">Tên đầy đủ (theo hợp đồng)</span>
                <input className={FIELD} disabled={disabled} value={value.fullName} onChange={(e) => onChange({ ...value, fullName: e.target.value })} />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">Tên ngắn</span>
                <input className={FIELD} disabled={disabled} value={value.shortName} onChange={(e) => onChange({ ...value, shortName: e.target.value })} />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">Mã số thuế</span>
                <input className={FIELD} disabled={disabled} value={value.taxCode ?? ''} onChange={(e) => onChange({ ...value, taxCode: e.target.value || undefined })} />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">Quan hệ</span>
                <select className={FIELD} disabled={disabled} value={value.relation ?? 'AGENT'} onChange={(e) => onChange({ ...value, relation: e.target.value as 'DIRECT' | 'AGENT' })}>
                  <option value="DIRECT">Ký trực tiếp</option>
                  <option value="AGENT">Đại lý cấp 1</option>
                </select>
              </label>
              <p className="text-xs text-muted-foreground sm:col-span-2">SĐT, email, đầu mối: bổ sung sau trong Admin → Nhà cung cấp.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function HotelCard({ entry, job, flags, savedAcks, hotelOptions, areas, suppliers, rights, pending, run, onFind, unsaved }: Omit<Props, 'items'> & { entry: HotelReviewItem; flags: HotelFlag[]; savedAcks: string[]; unsaved: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { raw, ai, item, target } = entry
  const d = raw.draft
  const locked = !rights.editable || item?.status === 'imported' || item?.status === 'importing'
  const [mode, setMode] = useState<HotelDecision['mode']>(target ? 'fill_existing' : 'create_draft')
  const rows = mode === 'fill_existing' && entry.compareTarget ? entry.compareTarget : entry.compareNew
  const [chosen, setChosen] = useState<Record<string, Set<string>>>({})
  const keyId = `${mode}|${target?.id ?? ''}`
  const keys = chosen[keyId] ?? new Set(rows.filter((r) => r.defaultOn).map((r) => r.key))
  const [areaId, setAreaId] = useState(raw.areaId ?? '')
  const [supplier, setSupplier] = useState<SupplierChoice>(() => defaultSupplier(raw, rights))
  const [rejectNote, setRejectNote] = useState('')
  const flagsByKey = useMemo(() => {
    const map = new Map<string, HotelFlag[]>()
    for (const f of flags) if (f.key && f.tour === entry.index && f.level !== 'info') map.set(f.key, [...(map.get(f.key) ?? []), f])
    return map
  }, [flags, entry.index])
  const decision: HotelDecision = { mode, keys: [...keys], targetId: mode === 'fill_existing' ? target?.id : null, areaId: mode === 'create_draft' ? areaId || null : null }
  const gate = hotelGate({ index: entry.index, flags, acknowledged: savedAcks, item: raw, decision })
  const live = mode === 'fill_existing' && target?.status === 'PUBLISHED'
  const blocked = rights.blockedSelf ? 'Bạn đã tải file này lên nên không tự nhập được. Nhờ người duyệt khác.' : !rights.ready ? 'Cần chạy SQL 0055 trên máy chủ trước khi nhập.' : !rights.canWriteHotel ? 'Bạn cần quyền quản lý khách sạn (showroom.manage).' : live && !rights.canEditLive ? 'Khách sạn đang hiển thị: cần quyền sửa mục đang hiển thị.' : unsaved ? 'Có thay đổi chưa lưu: bấm "Lưu & tính lại" trước.' : !gate.ok ? gate.reason : ''
  const toggle = (key: string) => {
    const next = new Set(keys)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setChosen({ ...chosen, [keyId]: next })
  }
  const setTarget = (id: string) => {
    const next = new URLSearchParams(params.toString())
    next.set(`so-voi-${entry.index}`, id || 'moi')
    router.replace(`${pathname}?${next.toString()}`, { scroll: false })
    setMode(id ? 'fill_existing' : 'create_draft')
  }

  return (
    <Section title={`Khách sạn ${entry.index + 1}: ${d.name}`} icon={<BedDouble className="size-5 text-mv-journey-blue" />}>
      <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted-foreground">Loại hình: </dt><dd className="inline font-semibold">{d.propertyType ? PROPERTY_TYPE_LABELS[d.propertyType] : '—'}{d.starRating ? ` · ${d.starRating} sao${d.starBasis === 'SUPPLIER' ? ' (theo tài liệu)' : ' (chưa xác minh)'}` : ''}</dd></div>
        <div><dt className="inline text-muted-foreground">Nơi trong file: </dt><dd className="inline">{raw.meta.areaHint ?? d.location.address ?? '—'}</dd></div>
        <div><dt className="inline text-muted-foreground">Thời hạn file: </dt><dd className="inline">{raw.meta.validFrom || raw.meta.validTo ? `${dmy(raw.meta.validFrom) || '?'} → ${dmy(raw.meta.validTo) || '?'}` : '—'}</dd></div>
        <div><dt className="inline text-muted-foreground">Bảng giá trong file: </dt><dd className="inline">{raw.meta.priceTablesFound ? 'Có (không đưa lên web)' : 'Không'}</dd></div>
      </dl>

      {item?.status === 'imported' ? (
        <ImportedHotel item={item} />
      ) : (
        <div className="space-y-3 rounded-xl border-2 border-primary/20 bg-primary/5 p-4">
          <p className="font-display text-base font-bold">Quyết định khách sạn {entry.index + 1}</p>
          {item && (
            <p className="text-xs">
              Trạng thái: <b>{AI_ITEM_STATUS_LABEL[item.status]}</b>
              {item.error ? ` · ${item.error}` : ''}
              {item.note ? ` · Lý do: ${item.note}` : ''}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">Ghi vào:</span>
            <select className={cn(FIELD, 'w-auto max-w-full')} disabled={locked} value={target && mode === 'fill_existing' ? target.id : ''} onChange={(e) => setTarget(e.target.value)}>
              <option value="">+ Tạo khách sạn nháp mới</option>
              {hotelOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  Điền vào: {h.name} ({h.status === 'PUBLISHED' ? 'đang hiển thị' : h.status === 'DRAFT' ? 'nháp' : 'đã ẩn'})
                </option>
              ))}
            </select>
            {raw.match && (!target || target.id !== raw.match.id) && (
              <button type="button" className="text-xs font-semibold text-mv-journey-blue hover:underline" onClick={() => setTarget(raw.match!.id)}>
                Máy thấy trùng “{raw.match.name}”: điền vào đó
              </button>
            )}
          </div>
          {mode === 'fill_existing' && target ? (
            <p className="text-xs text-muted-foreground">
              Ô đang trống được tích sẵn. Ô đã có dữ liệu khác chỉ ghi khi anh chị tích. Lời giới thiệu AI viết không tích sẵn.
              {live && <b className="text-amber-800"> Khách sạn đang hiển thị: ô được ghi lên web ngay.</b>}
            </p>
          ) : (
            <label className="block max-w-md space-y-1 text-sm">
              <span className="font-semibold">Vùng trên web</span>
              <select className={FIELD} disabled={locked} value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                <option value="">— Chọn vùng —</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.region ? ` (${a.region})` : ''}
                  </option>
                ))}
              </select>
              <span className="block text-xs text-muted-foreground">Chưa có vùng phù hợp: tạo vùng ở Admin → Khách sạn rồi tải lại trang. Khách sạn mới luôn ở dạng NHÁP.</span>
            </label>
          )}
          <SupplierBox raw={raw} value={supplier} onChange={setSupplier} suppliers={suppliers} rights={rights} disabled={locked} targetHasSupplier={Boolean(mode === 'fill_existing' && target && hotelOptions.find((h) => h.id === target.id)?.hasSupplier)} />
          <FieldTable rows={rows} keys={keys} onToggle={toggle} fill={mode === 'fill_existing' && Boolean(target)} flagsByKey={flagsByKey} disabled={locked} />
          {gate.missing.length > 0 && (
            <details className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-950">
              <summary className="cursor-pointer font-semibold">File còn thiếu ({gate.missing.length}): vẫn nhập nháp được</summary>
              <ul className="mt-2 list-disc space-y-0.5 pl-5">
                {gate.missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </details>
          )}
          {!locked && (
            <div className="flex flex-wrap items-center gap-3">
              <MVButton
                size="sm"
                loading={pending}
                disabled={Boolean(blocked)}
                onClick={() => run(() => importHotelAction(job.id, entry.index, { ...decision, supplier }))}
              >
                <ShieldCheck /> {mode === 'fill_existing' && target ? `Điền ${keys.size} ô vào “${target.name}”` : 'Tạo khách sạn nháp'}
              </MVButton>
              {blocked && (
                <span className="flex items-center gap-1 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="size-4" /> {blocked}
                </span>
              )}
            </div>
          )}
          {!locked && (
            <div className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <label className="min-w-56 flex-1 space-y-1 text-xs">
                <span className="font-semibold">Từ chối khách sạn này: lý do (bắt buộc)</span>
                <input className={FIELD} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
              </label>
              <MVButton size="sm" variant="danger" loading={pending} disabled={rejectNote.trim().length < REASON_MIN} onClick={() => run(() => rejectHotelAction(job.id, entry.index, rejectNote))}>
                <XCircle /> Từ chối
              </MVButton>
            </div>
          )}
        </div>
      )}

      <details className="rounded-lg border border-border p-3 text-sm" open>
        <summary className="cursor-pointer font-semibold">Hạng phòng ({d.spec.rooms.length}) và câu trích từ file</summary>
        <div className="mt-3">
          <RoomsTable ai={ai} raw={raw} onFind={onFind} />
        </div>
      </details>
      {(d.summary || d.description || d.spec.highlights.length > 0) && (
        <details className="rounded-lg border border-violet-200 bg-violet-50/40 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">
            <PenLine className="mr-1 inline size-4" /> Lời giới thiệu AI viết (cần duyệt)
          </summary>
          <div className="mt-3 space-y-2">
            {d.tagline && <p className="font-semibold">{d.tagline}</p>}
            {d.summary && <p>{d.summary}</p>}
            {d.description && <p className="whitespace-pre-line text-muted-foreground">{d.description}</p>}
            {d.spec.highlights.length > 0 && (
              <ul className="list-disc pl-5">
                {d.spec.highlights.map((h, i) => (
                  <li key={i}>
                    <b>{h.title}</b>
                    {h.text ? `: ${h.text}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      )}
    </Section>
  )
}

/** The hotel part of the review page (header, errors, file panel and log stay in AiImportReview). */
export function HotelImportReview(props: Props) {
  const { job, items, rights, pending, run } = props
  const flags = useMemo(() => (job.hotelChecks?.flags ?? []) as HotelFlag[], [job.hotelChecks])
  const counts = countFlags(flags)
  const [acked, setAcked] = useState<Set<string>>(() => new Set(job.options.acknowledged))
  const [hiddenNames, setHiddenNames] = useState(job.options.hiddenNames.join(', '))
  const [json, setJson] = useState('')
  const [rejectNote, setRejectNote] = useState('')
  const savedAcks = job.options.acknowledged
  const mustTick = flags.filter(isTickable)
  const saved = new Set(savedAcks)
  const unsaved = mustTick.some((f) => acked.has(flagKey(f)) !== saved.has(flagKey(f)))
  const decided = items.filter((i) => i.item && i.item.status !== 'failed').length
  const website = job.hotelChecks?.website
  const toggle = (key: string) =>
    setAcked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <div className="space-y-6">
      {website && (
        <p className={cn('flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm', website.ok ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-300 bg-amber-50 text-amber-950')}>
          <Globe className="size-4" /> Trang web chính thức: <b className="break-all">{website.url}</b> {website.ok ? '· AI đã đọc cùng các file.' : `· Không đọc được (${website.reason}). AI chỉ đọc file.`}
        </p>
      )}
      <Section title={`Cờ kiểm tra: ${counts.red} đỏ · ${counts.yellow} vàng · ${counts.info} thông tin`}>
        <p className="text-sm text-muted-foreground">
          <b>Phải sửa</b>: có giá, số điện thoại, email hoặc tên đại lý trong chữ hiện web. Sửa trong JSON bên dưới hoặc bỏ tích ô đó ở khung quyết định. <b>Có thể sai</b>: con số chưa khớp câu trích, so với file rồi đánh dấu. <b>Thiếu trong file</b>: vẫn nhập nháp được. Đánh dấu xong bấm <b>Lưu &amp; tính lại</b>.
        </p>
        <FlagList flags={flags} acked={acked} editable={rights.editable} onToggle={toggle} showHotel />
        {rights.editable && mustTick.length > 0 && (
          <button type="button" className="text-xs font-semibold text-mv-journey-blue hover:underline" onClick={() => setAcked(new Set([...acked, ...flags.filter((f) => f.level === 'yellow' && isTickable(f)).map(flagKey)]))}>
            Đánh dấu tất cả cờ vàng đã đối chiếu
          </button>
        )}
      </Section>

      {items.map((entry) => (
        <HotelCard key={entry.index} {...props} entry={entry} flags={flags} savedAcks={savedAcks} unsaved={unsaved} />
      ))}

      {rights.editable && (
        <Section title="Duyệt">
          <label className="block max-w-xl space-y-1 text-sm">
            <span className="font-semibold">Tên cần ẩn (đại lý, người bán)</span>
            <input className={FIELD} value={hiddenNames} onChange={(e) => setHiddenNames(e.target.value)} />
          </label>
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">Sửa trực tiếp dữ liệu AI (JSON, cho người quen)</summary>
            <p className="mt-2 text-xs text-muted-foreground">Xóa chỗ có giá / số điện thoại, sửa số cho khớp file rồi bấm Lưu &amp; tính lại: máy kiểm tra lại toàn bộ. Để trống là giữ nguyên. Ảnh và lời văn chi tiết sửa sau trong trang khách sạn.</p>
            <button type="button" className="mt-2 text-xs font-semibold text-mv-journey-blue hover:underline" onClick={() => setJson(JSON.stringify(job.hotelReviewed ?? job.hotelExtraction, null, 2))}>
              Nạp bản hiện tại để sửa
            </button>
            <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={json ? 18 : 3} className={cn(FIELD, 'mt-2 font-mono text-[12px]')} />
          </details>
          <div className="flex flex-wrap items-center gap-3">
            <MVButton variant="outline" size="sm" loading={pending} onClick={() => run(() => saveHotelReviewAction(job.id, { acknowledged: [...acked], hiddenNames, extractionJson: json }))}>
              <ShieldCheck /> Lưu &amp; tính lại
            </MVButton>
            {unsaved && <span className="text-xs text-muted-foreground">Bấm &quot;Lưu &amp; tính lại&quot; để lưu dấu đối chiếu.</span>}
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Sparkles className="size-3.5" /> Nhập hoặc từ chối ở khung quyết định của từng khách sạn{decided ? ` (đã quyết định ${decided}/${items.length})` : ''}.
            </span>
          </div>
          <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
            <label className="min-w-64 flex-1 space-y-1 text-sm">
              <span className="font-semibold">{decided ? 'Từ chối các khách sạn còn lại: lý do (bắt buộc)' : 'Từ chối cả file: lý do (bắt buộc)'}</span>
              <input className={FIELD} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
            </label>
            <MVButton variant="danger" size="sm" loading={pending} disabled={rejectNote.trim().length < REASON_MIN} onClick={() => run(() => rejectHotelAction(job.id, null, rejectNote))}>
              <XCircle /> {decided ? 'Từ chối các khách sạn còn lại' : 'Từ chối cả file'}
            </MVButton>
          </div>
        </Section>
      )}
    </div>
  )
}
