'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Search } from 'lucide-react'
import { COUNTRY_REGIONS, searchCountries, type SharedCountry } from '@/lib/countries/model'
import { saveCountryAction } from '@/app/admin/danh-muc-nuoc/actions'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-70'

type Draft = { isNew: boolean; code: string; name: string; nameEn: string; region: string; tourCode: string; aliases: string; active: boolean }

const EMPTY: Draft = { isNew: true, code: '', name: '', nameEn: '', region: COUNTRY_REGIONS[0], tourCode: '', aliases: '', active: true }

const toDraft = (c: SharedCountry): Draft => ({
  isNew: false, code: c.code, name: c.name, nameEn: c.nameEn, region: c.region, tourCode: c.tourCode ?? '', aliases: c.aliases.join('\n'), active: c.active,
})

const letters = (text: string, max: number) => text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, max)

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1 text-sm', className)}>
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

export function CountryManager({ countries, usage }: { countries: SharedCountry[]; usage: Record<string, number> }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('')
  const [show, setShow] = useState<'' | 'used' | 'hidden'>('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const rows = useMemo(
    () =>
      searchCountries(countries, query).filter(
        (c) => (!region || c.region === region) && (show === '' || (show === 'used' ? (usage[c.code] ?? 0) > 0 : !c.active)),
      ),
    [countries, query, region, show, usage],
  )
  const saved = draft && !draft.isNew ? countries.find((c) => c.code === draft.code) : undefined
  const draftUsage = saved ? (usage[saved.code] ?? 0) : 0
  const sameCode = draft?.tourCode ? countries.filter((c) => c.code !== draft.code && c.tourCode === draft.tourCode).map((c) => c.name) : []

  function edit(next: Draft | null) {
    setDraft(next)
    setError(null)
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    setError(null)
    startTransition(async () => {
      const result = await saveCountryAction(draft.isNew, {
        code: draft.code,
        name: draft.nameEn,
        nameVi: draft.name,
        region: draft.region,
        tourCode: draft.tourCode || null,
        aliases: draft.aliases.split('\n').map((a) => a.trim()).filter(Boolean),
        status: draft.active ? 'ACTIVE' : 'INACTIVE',
      })
      if (!result.ok) return setError(result.message)
      setDraft(null)
      router.refresh()
    })
  }

  const form = draft && (
    <form onSubmit={save} className="space-y-4 rounded-xl border border-primary/40 bg-card p-5">
      <h2 className="font-display text-base font-semibold">{draft.isNew ? 'Thêm nước' : `Sửa ${saved?.name ?? draft.name}`}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Tên dùng chung *" hint="Tên hiện trong Admin và ngoài web">
          <input required maxLength={80} className={INPUT} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </Field>
        <Field label="Tên tiếng Anh *">
          <input required maxLength={100} className={INPUT} value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} />
        </Field>
        <Field label="Khu vực *">
          <select className={INPUT} value={draft.region} onChange={(e) => setDraft({ ...draft, region: e.target.value })}>
            {[...new Set([...COUNTRY_REGIONS, draft.region])].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
        <Field label="Mã quốc tế *" hint={draft.isNew ? '2 chữ theo chuẩn ISO, vd JP. Lưu rồi không đổi' : 'Theo chuẩn ISO, không đổi'}>
          <input required className={cn(INPUT, 'font-mono')} value={draft.code} disabled={!draft.isNew} onChange={(e) => setDraft({ ...draft, code: letters(e.target.value, 2) })} />
        </Field>
        <Field label="Mã trong mã tour" hint="2 hoặc 3 chữ. Đổi chỉ áp dụng cho mã tạo sau, mã tour đã cấp giữ nguyên">
          <input className={cn(INPUT, 'font-mono')} value={draft.tourCode} onChange={(e) => setDraft({ ...draft, tourCode: letters(e.target.value, 3) })} />
        </Field>
        <Field label="Trạng thái" hint="Đang ẩn: không hiện khi chọn nước, tour cũ vẫn giữ">
          <select className={INPUT} value={draft.active ? '1' : ''} disabled={draft.isNew} onChange={(e) => setDraft({ ...draft, active: e.target.value === '1' })}>
            <option value="1">Đang dùng</option>
            <option value="">Đang ẩn</option>
          </select>
        </Field>
      </div>
      <Field label="Tên gọi khác" hint="Mỗi dòng một tên. Tour nhập bằng một trong các tên này sẽ tự đổi về tên dùng chung.">
        <textarea rows={3} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" value={draft.aliases} onChange={(e) => setDraft({ ...draft, aliases: e.target.value })} />
      </Field>
      {sameCode.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Mã {draft.tourCode} đang dùng chung với {sameCode.slice(0, 4).join(', ')}
          {sameCode.length > 4 && ` và ${sameCode.length - 4} nước khác`}. Dùng chung vẫn được, số thứ tự tour sẽ nối tiếp nhau.
        </p>
      )}
      {saved && draftUsage > 0 && draft.name.trim() !== saved.name && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Đổi tên sẽ đổi luôn trên {draftUsage} tour ghép, kể cả tour đang hiện ngoài web. Tên cũ được giữ làm tên gọi khác.
        </p>
      )}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {pending ? 'Đang lưu...' : 'Lưu'}
        </button>
        <button type="button" onClick={() => edit(null)} className="h-10 rounded-lg border border-border px-4 text-sm font-medium">
          Hủy
        </button>
      </div>
    </form>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <input type="search" aria-label="Tìm nước" placeholder="Tìm theo tên, tên gọi khác hoặc mã" className={cn(INPUT, 'pl-9')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Khu vực" className={cn(INPUT, 'sm:w-52')} value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">Mọi khu vực</option>
          {COUNTRY_REGIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select aria-label="Lọc" className={cn(INPUT, 'sm:w-44')} value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
          <option value="">Tất cả</option>
          <option value="used">Đang có tour</option>
          <option value="hidden">Đang ẩn</option>
        </select>
        <button type="button" onClick={() => edit(EMPTY)} className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
          <Plus className="size-4" /> Thêm nước
        </button>
      </div>

      {draft?.isNew && form}
      <p className="text-xs text-muted-foreground">
        {rows.length} / {countries.length} nước và vùng lãnh thổ
      </p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {rows.map((c) =>
          !draft?.isNew && draft?.code === c.code ? (
            <li key={c.code} className="p-3">
              {form}
            </li>
          ) : (
            <li key={c.code} className={cn('flex items-center gap-3 px-4 py-2.5', !c.active && 'opacity-60')}>
              <span title="Mã trong mã tour" className="w-11 shrink-0 rounded-md bg-muted py-1 text-center font-mono text-xs font-bold">
                {c.tourCode ?? '—'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {c.name}
                  {!c.active && <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs font-normal">Đang ẩn</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {c.region}
                  {c.aliases.length > 0 && ` · Tên khác: ${c.aliases.join(', ')}`}
                </p>
              </div>
              {(usage[c.code] ?? 0) > 0 && <span className="shrink-0 text-xs font-medium text-primary">{usage[c.code]} tour</span>}
              <button type="button" aria-label={`Sửa ${c.name}`} onClick={() => edit(toDraft(c))} className="shrink-0 rounded-lg border border-border p-2 hover:bg-muted">
                <Pencil className="size-4" />
              </button>
            </li>
          ),
        )}
        {rows.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">Không có nước nào khớp.</li>}
      </ul>
    </div>
  )
}
