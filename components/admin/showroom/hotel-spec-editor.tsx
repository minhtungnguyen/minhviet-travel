'use client'

import { Plus, Sparkles, Trash2 } from 'lucide-react'
import {
  AMENITY_LABELS,
  BEACH_ACCESS,
  BEACH_ACCESS_LABELS,
  BREAKFAST_KINDS,
  BREAKFAST_LABELS,
  CHILD_AGE_BASES,
  CHILD_AGE_BASIS_LABELS,
  POOL_KINDS,
  POOL_KIND_LABELS,
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  ROOM_VIEWS,
  ROOM_VIEW_LABELS,
  STANDARD_AMENITIES,
  STAR_BASES,
  STAR_BASIS_LABELS,
  SUITABLE_FOR,
  SUITABLE_FOR_LABELS,
  findMoneyText,
  suggestSuitableFor,
  type PropertyType,
  type StarBasis,
} from '@/lib/showroom/hotel-spec'
import {
  emptyMeetingRow,
  emptyPoolRow,
  emptyRoomRow,
  formToSpec,
  formToSpecInput,
  type HotelSpecForm,
  type MeetingRow,
  type PoolRow,
  type RoomRow,
  type Tri,
} from '@/lib/showroom/hotel-spec-codec'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'
const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-[13px] leading-relaxed outline-none focus:border-primary'
const SECTION = 'min-w-0 space-y-4 rounded-xl border border-border bg-card p-5'

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 space-y-1.5 ${className ?? ''}`}>
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

export interface HotelHeadlineForm {
  propertyType: '' | PropertyType
  starRating: string
  starBasis: '' | StarBasis
  supplierId: string
}

export type SupplierPick = { id: string; code: string; name: string; status: string }

function TriSelect({ value, onChange, disabled, label }: { value: Tri; onChange: (v: Tri) => void; disabled: boolean; label: string }) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select className={INPUT} value={value} onChange={(e) => onChange(e.target.value as Tri)} disabled={disabled}>
        <option value="">Chưa rõ</option>
        <option value="yes">Có</option>
        <option value="no">Không</option>
      </select>
    </label>
  )
}

/**
 * "Thẻ thông số khách sạn" blocks of the showroom form (design 15/12/2026).
 * No price field anywhere: rates stay in the supplier's locked TA file.
 */
export function HotelSpecEditor({
  head,
  setHead,
  spec,
  setSpec,
  readOnly,
  suppliers,
  canPickSupplier,
  internalCode,
}: {
  head: HotelHeadlineForm
  setHead: (patch: Partial<HotelHeadlineForm>) => void
  spec: HotelSpecForm
  setSpec: (patch: Partial<HotelSpecForm>) => void
  readOnly: boolean
  suppliers: SupplierPick[]
  canPickSupplier: boolean
  internalCode?: string
}) {
  const isHomestay = head.propertyType === 'HOMESTAY'
  const t = (key: keyof HotelSpecForm) => ({
    value: spec[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSpec({ [key]: e.target.value } as Partial<HotelSpecForm>),
    disabled: readOnly,
  })
  const parsed = formToSpec(spec)
  const money = findMoneyText(formToSpecInput(spec))
  const suggestion = parsed.success
    ? suggestSuitableFor({ propertyType: head.propertyType || null }, parsed.data).filter((key) => !spec.suitableFor.includes(key))
    : []

  const updateRow = <T extends { key: string }>(list: T[], key: string, patch: Partial<T>) => list.map((row) => (row.key === key ? { ...row, ...patch } : row))
  const toggle = <T extends string>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])
  const roomFlags: { key: keyof RoomRow; label: string }[] = [
    { key: 'extraBed', label: 'Kê thêm giường' },
    { key: 'balcony', label: 'Ban công' },
    { key: 'bathtub', label: 'Bồn tắm' },
    { key: 'connecting', label: 'Phòng thông nhau' },
    ...(isHomestay ? [{ key: 'sharedBathroom' as const, label: 'Phòng tắm chung' }] : []),
  ]

  return (
    <>
      <section className={SECTION}>
        <h2 className="font-display text-base font-semibold">Loại hình, hạng sao và nhà cung cấp</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Loại hình *" hint="Lọc trên trang /hotels.">
            <select className={INPUT} value={head.propertyType} onChange={(e) => setHead({ propertyType: e.target.value as PropertyType })} disabled={readOnly}>
              <option value="">Chưa chọn</option>
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>{PROPERTY_TYPE_LABELS[type]}</option>
              ))}
            </select>
          </Field>
          <Field label="Hạng sao" hint="Để trống với homestay.">
            <select className={INPUT} value={head.starRating} onChange={(e) => setHead({ starRating: e.target.value })} disabled={readOnly}>
              <option value="">Không ghi</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={String(n)}>{n} sao</option>
              ))}
            </select>
          </Field>
          <Field label="Nguồn hạng sao" hint="Chưa xác minh thì web không hiện sao.">
            <select className={INPUT} value={head.starBasis} onChange={(e) => setHead({ starBasis: e.target.value as StarBasis })} disabled={readOnly || !head.starRating}>
              <option value="">Chọn nguồn</option>
              {STAR_BASES.map((basis) => (
                <option key={basis} value={basis}>{STAR_BASIS_LABELS[basis]}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {canPickSupplier ? (
            <Field label="Nhà cung cấp chính (chỉ nhân viên thấy)" hint="Chọn lần đầu thì máy tự cấp mã KS_<KÝ HIỆU>_001. Có mã rồi thì không đổi được.">
              <select
                className={INPUT}
                value={head.supplierId}
                onChange={(e) => setHead({ supplierId: e.target.value })}
                disabled={readOnly || Boolean(internalCode)}
              >
                <option value="">Chưa chọn</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id} disabled={s.status !== 'ACTIVE' && s.id !== head.supplierId}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <p className="self-end text-xs text-muted-foreground">Chọn nhà cung cấp cần quyền xem nhà cung cấp (supplier.read).</p>
          )}
          <Field label="Mã nội bộ">
            <input className={`${INPUT} font-mono`} value={internalCode ?? (head.supplierId ? 'Tự cấp khi lưu' : '')} disabled readOnly />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Thương hiệu / đơn vị vận hành"><input className={INPUT} {...t('brand')} /></Field>
          <Field label="Tổng số phòng"><input inputMode="numeric" className={INPUT} {...t('totalRooms')} /></Field>
          <Field label="Số tầng / số căn" hint="VD: 12 tầng, 40 căn villa"><input className={INPUT} {...t('buildingNote')} /></Field>
          <Field label="Năm khai trương"><input inputMode="numeric" className={INPUT} {...t('openedYear')} /></Field>
          <Field label="Năm cải tạo gần nhất"><input inputMode="numeric" className={INPUT} {...t('renovatedYear')} /></Field>
        </div>
        <Field label="Vì sao nên chọn (3–5 điểm)" hint="Mỗi dòng: Tiêu đề | Một câu giải thích.">
          <textarea rows={4} className={AREA} {...t('highlights')} />
        </Field>
      </section>

      <section className={SECTION}>
        <h2 className="font-display text-base font-semibold">Vị trí và khoảng cách</h2>
        <Field label="Vị trí so với biển">
          <select className={INPUT} value={spec.beachAccess} onChange={(e) => setSpec({ beachAccess: e.target.value as HotelSpecForm['beachAccess'] })} disabled={readOnly}>
            <option value="">Chưa ghi</option>
            {BEACH_ACCESS.map((key) => (
              <option key={key} value={key}>{BEACH_ACCESS_LABELS[key]}</option>
            ))}
          </select>
        </Field>
        <Field label="Khoảng cách" hint="Mỗi dòng: Nơi | Khoảng cách. VD: Sân bay Vân Đồn | ~60 km · 1 giờ">
          <textarea rows={4} className={AREA} {...t('distances')} />
        </Field>
      </section>

      <section className={SECTION}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold">Hạng phòng chi tiết</h2>
          {!readOnly && (
            <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-primary" onClick={() => setSpec({ rooms: [...spec.rooms, emptyRoomRow()] })}>
              <Plus className="size-4" /> Thêm hạng phòng
            </button>
          )}
        </div>
        {spec.rooms.length === 0 && <p className="text-sm text-muted-foreground">Chưa có hạng phòng chi tiết. Web dùng danh sách hạng phòng ngắn ở trên nếu có.</p>}
        {spec.rooms.map((room, index) => {
          const set = (patch: Partial<RoomRow>) => setSpec({ rooms: updateRow(spec.rooms, room.key, patch) })
          return (
            <fieldset key={room.key} className="min-w-0 space-y-3 rounded-lg border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Hạng {index + 1}</p>
                {!readOnly && (
                  <button type="button" aria-label="Xóa hạng phòng" className="text-muted-foreground hover:text-destructive" onClick={() => setSpec({ rooms: spec.rooms.filter((r) => r.key !== room.key) })}>
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Tên hạng *" className="sm:col-span-2"><input className={INPUT} value={room.name} onChange={(e) => set({ name: e.target.value })} disabled={readOnly} /></Field>
                <Field label="m² từ"><input inputMode="decimal" className={INPUT} value={room.sizeMin} onChange={(e) => set({ sizeMin: e.target.value })} disabled={readOnly} /></Field>
                <Field label="m² đến"><input inputMode="decimal" className={INPUT} value={room.sizeMax} onChange={(e) => set({ sizeMax: e.target.value })} disabled={readOnly} /></Field>
                <Field label="Giường" className="sm:col-span-2"><input className={INPUT} placeholder="1 King hoặc 2 giường đơn" value={room.beds} onChange={(e) => set({ beds: e.target.value })} disabled={readOnly} /></Field>
                <Field label="Hướng nhìn">
                  <select className={INPUT} value={room.view} onChange={(e) => set({ view: e.target.value as RoomRow['view'] })} disabled={readOnly}>
                    <option value="">Chưa ghi</option>
                    {ROOM_VIEWS.map((view) => <option key={view} value={view}>{ROOM_VIEW_LABELS[view]}</option>)}
                  </select>
                </Field>
                <Field label="Số phòng loại này"><input inputMode="numeric" className={INPUT} value={room.count} onChange={(e) => set({ count: e.target.value })} disabled={readOnly} /></Field>
                <Field label="Sức chứa" hint="Nhiều phương án, cách nhau bởi dấu ;" className="sm:col-span-3">
                  <input className={INPUT} placeholder="2 người lớn + 2 trẻ em; 3 người lớn" value={room.occupancy} onChange={(e) => set({ occupancy: e.target.value })} disabled={readOnly} />
                </Field>
                <Field label="Trẻ em đến tuổi"><input inputMode="numeric" className={INPUT} placeholder="11" value={room.maxChildAge} onChange={(e) => set({ maxChildAge: e.target.value })} disabled={readOnly} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {roomFlags.map((flag) => (
                  <TriSelect key={flag.key} label={flag.label} value={room[flag.key] as Tri} onChange={(v) => set({ [flag.key]: v } as Partial<RoomRow>)} disabled={readOnly} />
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hợp với"><input className={INPUT} placeholder="Cặp đôi, gia đình 1 con nhỏ" value={room.suitableFor} onChange={(e) => set({ suitableFor: e.target.value })} disabled={readOnly} /></Field>
                <Field label="Ghi chú"><input className={INPUT} value={room.note} onChange={(e) => set({ note: e.target.value })} disabled={readOnly} /></Field>
              </div>
            </fieldset>
          )
        })}
        <Field label="Phòng đã gồm" hint="Mỗi dòng một ý, không ghi tiền. VD: Ăn sáng cho số khách tối đa · Nước uống, trà, cà phê · Bể bơi, gym">
          <textarea rows={3} className={AREA} {...t('roomIncludes')} />
        </Field>
      </section>

      <section className={SECTION}>
        <h2 className="font-display text-base font-semibold">Ăn uống, hồ bơi, tiện ích</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ăn sáng">
            <select className={INPUT} value={spec.breakfast} onChange={(e) => setSpec({ breakfast: e.target.value as HotelSpecForm['breakfast'] })} disabled={readOnly}>
              <option value="">Chưa ghi</option>
              {BREAKFAST_KINDS.map((key) => <option key={key} value={key}>{BREAKFAST_LABELS[key]}</option>)}
            </select>
          </Field>
          <Field label="Tiệc nhận đặt" hint="Mỗi dòng: BBQ bãi biển, Gala dinner, Tiệc cưới...">
            <textarea rows={2} className={AREA} {...t('eventsCatering')} />
          </Field>
        </div>
        <Field label="Nhà hàng, bar" hint="Mỗi dòng: Tên | Ẩm thực. VD: Akoya | Nhật Bản">
          <textarea rows={3} className={AREA} {...t('outlets')} />
        </Field>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Hồ bơi</span>
            {!readOnly && (
              <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-primary" onClick={() => setSpec({ pools: [...spec.pools, emptyPoolRow()] })}>
                <Plus className="size-4" /> Thêm hồ bơi
              </button>
            )}
          </div>
          {spec.pools.map((pool) => {
            const set = (patch: Partial<PoolRow>) => setSpec({ pools: updateRow(spec.pools, pool.key, patch) })
            return (
              <div key={pool.key} className="grid grid-cols-[1fr_1fr_2fr_auto] items-end gap-2">
                <select className={INPUT} aria-label="Loại hồ" value={pool.kind} onChange={(e) => set({ kind: e.target.value as PoolRow['kind'] })} disabled={readOnly}>
                  {POOL_KINDS.map((kind) => <option key={kind} value={kind}>{POOL_KIND_LABELS[kind]}</option>)}
                </select>
                <input className={INPUT} aria-label="Diện tích m²" placeholder="m²" value={pool.sizeM2} onChange={(e) => set({ sizeM2: e.target.value })} disabled={readOnly} />
                <input className={INPUT} aria-label="Ghi chú" placeholder="Ghi chú (tầng 4, mở cả năm...)" value={pool.note} onChange={(e) => set({ note: e.target.value })} disabled={readOnly} />
                {!readOnly && (
                  <button type="button" aria-label="Xóa hồ bơi" className="pb-2.5 text-muted-foreground hover:text-destructive" onClick={() => setSpec({ pools: spec.pools.filter((p) => p.key !== pool.key) })}>
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <div>
          <p className="text-sm font-medium">Tiện ích chuẩn (dùng cho bộ lọc)</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STANDARD_AMENITIES.map((key) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={spec.amenityKeys.includes(key)} onChange={() => setSpec({ amenityKeys: toggle(spec.amenityKeys, key) })} disabled={readOnly} />
                {AMENITY_LABELS[key]}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Tiện ích khác ngoài danh sách: ghi ở ô &quot;Tiện ích&quot; phía trên.</p>
        </div>
      </section>

      <section className={SECTION}>
        <h2 className="font-display text-base font-semibold">Chính sách lưu trú (chữ, không ghi số tiền)</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Giờ nhận phòng"><input className={INPUT} placeholder="14:00" {...t('checkIn')} /></Field>
          <Field label="Giờ trả phòng"><input className={INPUT} placeholder="12:00" {...t('checkOut')} /></Field>
          <Field label="Cách tính tuổi trẻ">
            <select className={INPUT} value={spec.childAgeBasis} onChange={(e) => setSpec({ childAgeBasis: e.target.value as HotelSpecForm['childAgeBasis'] })} disabled={readOnly}>
              <option value="">Chưa ghi</option>
              {CHILD_AGE_BASES.map((key) => <option key={key} value={key}>{CHILD_AGE_BASIS_LABELS[key]}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Trẻ em theo khoảng tuổi" hint="Mỗi dòng: 0-5 | Miễn phí khi ngủ chung giường bố mẹ. Dòng cuối có thể là 12+ | Như người lớn.">
          <textarea rows={3} className={AREA} {...t('childBands')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nhận sớm / trả muộn"><textarea rows={2} className={AREA} {...t('earlyLate')} /></Field>
          <Field label="Giường phụ / nôi em bé"><textarea rows={2} className={AREA} {...t('extraBed')} /></Field>
          <Field label="Hủy, đổi phòng" hint="Trống thì web ghi: theo từng mùa, Minh Việt ghi rõ trong báo giá."><textarea rows={2} className={AREA} {...t('cancellation')} /></Field>
          <Field label="Giấy tờ nhận phòng" hint="VD: CCCD/VNeID, giấy khai sinh của trẻ, hộ chiếu + visa với khách nước ngoài"><textarea rows={2} className={AREA} {...t('documents')} /></Field>
          <Field label="Thú cưng"><input className={INPUT} {...t('pets')} /></Field>
          <Field label="Hút thuốc"><input className={INPUT} {...t('smoking')} /></Field>
        </div>
        <Field label="Dịp lễ" hint="Câu chung, không chi tiết giá. VD: Dịp lễ có thể yêu cầu ở tối thiểu 2 đêm, Minh Việt báo rõ khi gửi giá.">
          <input className={INPUT} {...t('holidayNote')} />
        </Field>
      </section>

      {!isHomestay && (
        <section className={SECTION}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold">Hội nghị và sự kiện (nếu có)</h2>
            {!readOnly && (
              <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-primary" onClick={() => setSpec({ meetingRooms: [...spec.meetingRooms, emptyMeetingRow()] })}>
                <Plus className="size-4" /> Thêm phòng hội nghị
              </button>
            )}
          </div>
          {spec.meetingRooms.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="pb-1 font-medium">Tên phòng</th><th className="pb-1 font-medium">m²</th><th className="pb-1 font-medium">Rạp hát</th>
                    <th className="pb-1 font-medium">Lớp học</th><th className="pb-1 font-medium">Bàn tròn</th><th className="pb-1 font-medium">Chữ U</th><th className="pb-1 font-medium">Ngoài trời</th><th />
                  </tr>
                </thead>
                <tbody>
                  {spec.meetingRooms.map((room) => {
                    const set = (patch: Partial<MeetingRow>) => setSpec({ meetingRooms: updateRow(spec.meetingRooms, room.key, patch) })
                    const cell = (key: 'name' | 'areaM2' | 'theater' | 'classroom' | 'banquet' | 'ushape') => (
                      <td className={key === 'name' ? 'min-w-44 pr-1.5 pb-1.5' : 'pr-1.5 pb-1.5'}><input className={INPUT} aria-label={key} value={room[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<MeetingRow>)} disabled={readOnly} /></td>
                    )
                    return (
                      <tr key={room.key}>
                        {cell('name')}{cell('areaM2')}{cell('theater')}{cell('classroom')}{cell('banquet')}{cell('ushape')}
                        <td className="pb-1.5 text-center"><input type="checkbox" aria-label="Ngoài trời" checked={room.outdoor} onChange={(e) => set({ outdoor: e.target.checked })} disabled={readOnly} /></td>
                        <td className="pb-1.5">
                          {!readOnly && (
                            <button type="button" aria-label="Xóa phòng hội nghị" className="text-muted-foreground hover:text-destructive" onClick={() => setSpec({ meetingRooms: spec.meetingRooms.filter((r) => r.key !== room.key) })}>
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Field label="Team building, bãi cỏ, thiết bị" hint="VD: Bãi biển phía Đông làm gala 500 khách; có màn LED, âm thanh.">
            <textarea rows={2} className={AREA} {...t('teamBuilding')} />
          </Field>
        </section>
      )}

      {isHomestay && (
        <section className={SECTION}>
          <h2 className="font-display text-base font-semibold">Riêng homestay</h2>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={spec.hostOnSite} onChange={(e) => setSpec({ hostOnSite: e.target.checked })} disabled={readOnly} />
            Chủ nhà ở cùng
          </label>
          <Field label="Trải nghiệm" hint="VD: Nấu cơm lam cùng chủ nhà; đi bộ bản Tả Van.">
            <textarea rows={2} className={AREA} {...t('experiences')} />
          </Field>
        </section>
      )}

      <section className={SECTION}>
        <h2 className="font-display text-base font-semibold">Phù hợp cho</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {SUITABLE_FOR.map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={spec.suitableFor.includes(key)} onChange={() => setSpec({ suitableFor: toggle(spec.suitableFor, key) })} disabled={readOnly} />
              {SUITABLE_FOR_LABELS[key]}
            </label>
          ))}
        </div>
        {suggestion.length > 0 && !readOnly && (
          <p className="flex flex-wrap items-center gap-2 rounded-lg bg-primary/5 px-3 py-2 text-sm">
            <Sparkles className="size-4 text-primary" /> Máy gợi ý thêm từ dữ liệu:
            {suggestion.map((key) => (
              <button key={key} type="button" className="rounded-full border border-primary/40 px-2.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/10" onClick={() => setSpec({ suitableFor: [...spec.suitableFor, key] })}>
                + {SUITABLE_FOR_LABELS[key]}
              </button>
            ))}
          </p>
        )}
        <p className="text-xs text-muted-foreground">Web chỉ hiện những ô đã tích. Gợi ý của máy cần nhân viên bấm xác nhận.</p>
      </section>

      {(money || !parsed.success) && (
        <p className="rounded-lg bg-warning/15 px-3.5 py-2.5 text-sm">
          {money
            ? `Có số tiền trong thẻ thông số ("${money.text.slice(0, 60)}"). Web không ghi giá: sửa thành chữ trước khi lưu.`
            : `Thẻ thông số chưa hợp lệ ở "${parsed.error?.issues[0]?.path.join('.')}": ${parsed.error?.issues[0]?.message}`}
        </p>
      )}
    </>
  )
}
