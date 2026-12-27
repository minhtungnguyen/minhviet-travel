'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { CircleCheck, Lightbulb, Link2, ListChecks, Lock, PackageOpen, Search, X } from 'lucide-react'
import { linkProductsAction } from '@/app/admin/nha-cung-cap/gan-san-pham/actions'
import { ListPager } from '@/components/admin/list/list-pager'
import { ListStats } from '@/components/admin/list/list-stats'
import { ListToolbar } from '@/components/admin/list/list-toolbar'
import { listHref, pageOf, type ListNavigate } from '@/lib/admin-list/core'
import {
  PRODUCT_KIND_INFO,
  PRODUCT_LINK_PATH,
  filterProductLinks,
  inLinkState,
  parseProductLinkFilters,
  planLinks,
  productKey,
  productLinkQuery,
  supplierChoices,
  type ProductKind,
  type ProductLinkRow,
  type ProductStatus,
  type SupplierChoice,
} from '@/lib/suppliers/product-links'
import type { LinkOutcome } from '@/lib/suppliers/product-links-service'
import { cn } from '@/lib/utils'

/** Every row is already in the browser: only the address changes. */
const navigate: ListNavigate = (href, replace) => window.history[replace ? 'replaceState' : 'pushState'](null, '', href)

const STATUS: Record<ProductStatus, { label: string; tone: string }> = {
  PUBLISHED: { label: 'Đang hiện', tone: 'bg-success/10 text-success' },
  DRAFT: { label: 'Nháp', tone: 'bg-secondary text-muted-foreground' },
  ARCHIVED: { label: 'Đã ẩn', tone: 'bg-secondary text-muted-foreground' },
}
const REMOVE = 'remove'

const Code = ({ children }: { children: string }) => <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-900">{children}</span>

export function ProductLinker({
  websiteId,
  kinds,
  rows: loaded,
  usedHotelCodes,
  suppliers,
  canAddSupplier,
}: {
  websiteId: string
  /** Kinds of product this person may link. */
  kinds: ProductKind[]
  rows: ProductLinkRow[]
  usedHotelCodes: string[]
  suppliers: SupplierChoice[]
  canAddSupplier: boolean
}) {
  const router = useRouter()
  const params = useSearchParams()
  const byId = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers])
  // A hint to a supplier no longer in use is no hint.
  const rows = useMemo(() => loaded.map((r) => (r.suggestedSupplierId && (r.locked || !byId.get(r.suggestedSupplierId)?.active) ? { ...r, suggestedSupplierId: undefined } : r)), [loaded, byId])
  const filters = useMemo(() => parseProductLinkFilters(Object.fromEntries(params)), [params])
  const found = useMemo(() => filterProductLinks(rows, filters, byId), [rows, filters, byId])
  const paged = pageOf(found, filters.page)
  const query = productLinkQuery({ ...filters, page: paged.page })

  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  const [picking, setPicking] = useState<{ supplierId?: string } | null>(null)
  const [result, setResult] = useState<(LinkOutcome & { supplier: string | null }) | null>(null)

  // Ticks survive a change of filter; a row that is gone or got locked meanwhile drops out.
  const chosen = rows.filter((r) => !r.locked && ticked.has(productKey(r)))
  const free = found.filter((r) => !r.locked)
  const allTicked = free.length > 0 && free.every((r) => ticked.has(productKey(r)))
  const tick = (list: ProductLinkRow[], on: boolean) => {
    const next = new Set(ticked)
    for (const r of list) next[on ? 'add' : 'delete'](productKey(r))
    setTicked(next)
  }

  const count = (state: Parameters<typeof inLinkState>[1]) => rows.filter((r) => inLinkState(r, state)).length
  const hintCount = count('goi-y')
  const inState = rows.filter((r) => inLinkState(r, filters.state))
  const hints = useMemo(() => {
    const groups = new Map<string, ProductLinkRow[]>()
    for (const r of rows) if (r.suggestedSupplierId) groups.set(r.suggestedSupplierId, [...(groups.get(r.suggestedSupplierId) ?? []), r])
    return [...groups]
  }, [rows])
  const only = (gan?: string) => listHref(PRODUCT_LINK_PATH, { gan })

  return (
    <div className="space-y-3">
      <ListStats
        navigate={navigate}
        stats={[
          { key: 'chua', label: 'Chưa gắn', hint: 'Bấm để lọc', value: count('chua'), Icon: PackageOpen, href: only(), active: filters.state === 'chua', warn: true },
          { key: 'goi-y', label: 'Có gợi ý', hint: 'Đoán được từ bảng giá', value: hintCount, Icon: Lightbulb, href: only('goi-y'), active: filters.state === 'goi-y' },
          { key: 'da', label: 'Đã gắn', hint: 'Bấm để lọc', value: count('da'), Icon: Link2, href: only('da'), active: filters.state === 'da' },
        ]}
      />
      <ListToolbar
        navigate={navigate}
        basePath={PRODUCT_LINK_PATH}
        query={query}
        placeholder="Tìm tên sản phẩm, mã, nhà cung cấp"
        sheetTitle="Lọc sản phẩm"
        selects={[
          {
            param: 'gan',
            label: 'Tình trạng',
            allLabel: 'Chưa gắn',
            options: [
              { value: 'goi-y', label: 'Có gợi ý' },
              { value: 'da', label: 'Đã gắn' },
              { value: 'tat-ca', label: 'Tất cả' },
            ],
            pills: true,
          },
        ]}
        chips={{
          param: 'loai',
          label: 'Loại',
          allLabel: 'Tất cả',
          allCount: inState.length,
          options: kinds.map((k) => ({ value: PRODUCT_KIND_INFO[k].slug, label: PRODUCT_KIND_INFO[k].label, count: inState.filter((r) => r.kind === k).length })),
          moreLabel: 'Loại khác',
        }}
      />

      {result && <ResultNote result={result} onClose={() => setResult(null)} />}
      {hints.map(([supplierId, list]) => (
        <div key={supplierId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm text-blue-950">
          <span className="min-w-0 flex-1 basis-64">
            <b>{list.length} sản phẩm</b> nhập từ cùng bảng giá với các sản phẩm đã gắn <b>{supplierName(byId.get(supplierId))}</b>. Kiểm tra lại rồi hãy lưu.
          </span>
          <button
            type="button"
            onClick={() => {
              setTicked(new Set(list.map(productKey)))
              setPicking({ supplierId })
            }}
            className="inline-flex h-9 items-center rounded-lg border border-blue-300 bg-white px-3 font-semibold"
          >
            Xem {list.length} sản phẩm này
          </button>
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span aria-live="polite">
          <b className="text-foreground">{found.length} sản phẩm</b>
        </span>
        {free.length > 0 && (
          <button type="button" onClick={() => tick(free, !allTicked)} className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
            <ListChecks className="size-4" aria-hidden /> {allTicked ? 'Bỏ đánh dấu' : 'Đánh dấu'} cả {free.length} sản phẩm
          </button>
        )}
      </div>

      {found.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {filters.state === 'chua' && !filters.q ? 'Mọi sản phẩm ở đây đã có nhà cung cấp.' : 'Không có sản phẩm nào khớp. Thử gõ ít chữ hơn hoặc xóa bộ lọc.'}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {paged.rows.map((r) => (
              <Row key={productKey(r)} row={r} supplier={byId.get(r.supplierId ?? '')} hint={byId.get(r.suggestedSupplierId ?? '')} checked={ticked.has(productKey(r)) && !r.locked} onTick={(on) => tick([r], on)} />
            ))}
          </ul>
          <ListPager navigate={navigate} basePath={PRODUCT_LINK_PATH} query={query} page={paged.page} pages={paged.pages} total={paged.total} noun="sản phẩm" />
        </>
      )}

      {chosen.length > 0 && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary bg-card p-3 shadow-xl">
          <span className="text-sm">
            Đã đánh dấu <b>{chosen.length} sản phẩm</b>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => setTicked(new Set())} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
              Bỏ hết
            </button>
            <button type="button" onClick={() => setPicking({})} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
              Chọn nhà cung cấp
            </button>
          </span>
        </div>
      )}

      {picking && chosen.length > 0 && (
        <LinkDialog
          websiteId={websiteId}
          products={chosen}
          suppliers={suppliers}
          byId={byId}
          usedHotelCodes={usedHotelCodes}
          startWith={picking.supplierId}
          canAddSupplier={canAddSupplier}
          onDrop={(r) => {
            tick([r], false)
            if (chosen.length === 1) setPicking(null)
          }}
          onClose={() => setPicking(null)}
          onSaved={(outcome, supplier) => {
            setResult({ ...outcome, supplier })
            setPicking(null)
            setTicked(new Set(outcome.failed.map((f) => f.key)))
            router.refresh()
          }}
        />
      )}
    </div>
  )
}

const supplierName = (s?: SupplierChoice) => (s ? `${s.code} · ${s.name}` : 'Nhà cung cấp khác')

function Row({ row, supplier, hint, checked, onTick }: { row: ProductLinkRow; supplier?: SupplierChoice; hint?: SupplierChoice; checked: boolean; onTick: (on: boolean) => void }) {
  const status = STATUS[row.status]
  return (
    <li className={cn('flex items-start gap-3 px-3 py-2.5 text-sm md:items-center', checked && 'bg-blue-50/60')}>
      {row.locked ? (
        <Lock className="mt-0.5 size-5 shrink-0 text-muted-foreground md:mt-0" aria-hidden />
      ) : (
        <input type="checkbox" checked={checked} onChange={(e) => onTick(e.target.checked)} aria-label={`Đánh dấu ${row.name}`} className="mt-0.5 size-5 shrink-0 accent-primary md:mt-0" />
      )}
      <div className="grid min-w-0 flex-1 gap-1 md:grid-cols-[minmax(0,1fr)_16rem] md:items-center md:gap-4">
        <div className="min-w-0">
          <Link href={`${PRODUCT_KIND_INFO[row.kind].adminPath}/${row.id}`} target="_blank" className="line-clamp-2 font-semibold hover:underline">
            {row.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>{PRODUCT_KIND_INFO[row.kind].label}</span>
            <span className={cn('rounded-full px-2 py-0.5', status.tone)}>{status.label}</span>
            {row.internalCode && <Code>{row.internalCode}</Code>}
          </div>
        </div>
        <div className="min-w-0 text-xs">
          {row.supplierId ? (
            <span className="text-sm text-foreground">{supplierName(supplier)}</span>
          ) : (
            <span className="font-semibold text-amber-700">Chưa gắn</span>
          )}
          {hint && <p className="mt-0.5 text-blue-900">Gợi ý: {supplierName(hint)}</p>}
          {row.locked && <p className="mt-0.5 text-muted-foreground">{row.locked}</p>}
        </div>
      </div>
    </li>
  )
}

function ResultNote({ result, onClose }: { result: LinkOutcome & { supplier: string | null }; onClose: () => void }) {
  const codes = result.done.filter((d) => d.newCode)
  return (
    <div role="status" className={cn('flex items-start gap-2 rounded-xl p-3 text-sm', result.failed.length ? 'bg-amber-50 text-amber-900' : 'bg-success/10 text-success')}>
      <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold">
          {result.supplier ? `Đã gắn ${result.done.length} sản phẩm cho ${result.supplier}.` : `Đã bỏ nhà cung cấp của ${result.done.length} sản phẩm.`}
          {result.failed.length > 0 && ` ${result.failed.length} sản phẩm chưa lưu được:`}
        </p>
        {result.failed.map((f) => (
          <p key={f.key}>
            • {f.name}: {f.reason}.
          </p>
        ))}
        {codes.length > 0 && <p>Mã mới: {codes.map((c) => `${c.name} (${c.newCode})`).join(', ')}.</p>}
      </div>
      <button type="button" onClick={onClose} aria-label="Đóng thông báo" className="rounded-full p-1 hover:bg-black/5">
        <X className="size-4" />
      </button>
    </div>
  )
}

/** Pick the supplier, see what will change, save. */
function LinkDialog({
  websiteId,
  products,
  suppliers,
  byId,
  usedHotelCodes,
  startWith,
  canAddSupplier,
  onDrop,
  onClose,
  onSaved,
}: {
  websiteId: string
  products: ProductLinkRow[]
  suppliers: SupplierChoice[]
  byId: Map<string, SupplierChoice>
  usedHotelCodes: string[]
  startWith?: string
  canAddSupplier: boolean
  onDrop: (row: ProductLinkRow) => void
  onClose: () => void
  onSaved: (outcome: LinkOutcome, supplier: string | null) => void
}) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<string | undefined>(startWith)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  // "Thêm nhà cung cấp" opens in another tab: read the list again on the way back.
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    if (!adding) return
    const refresh = () => router.refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [adding, router])

  const kinds = [...new Set(products.map((p) => p.kind))]
  const choices = supplierChoices(suppliers, kinds, search)
  const fitting = choices.filter((s) => s.fits)
  const others = choices.filter((s) => !s.fits)
  const supplier = byId.get(picked ?? '')
  const removing = picked === REMOVE
  const linked = products.filter((p) => p.supplierId)
  const plans = supplier || removing ? planLinks(products, supplier?.code ?? null, usedHotelCodes) : []
  const newCodes = plans.filter((p) => p.newCode).length
  const changes = removing ? linked.length : supplier ? products.filter((p) => p.supplierId !== supplier.id).length : 0

  const save = () =>
    startTransition(async () => {
      setError('')
      const answer = await linkProductsAction(websiteId, {
        supplierId: supplier?.id ?? null,
        items: products.map((p) => ({ kind: p.kind, id: p.id, seenSupplierId: p.supplierId ?? null })),
      }).catch(() => ({ ok: false as const, message: 'Mất kết nối, chưa rõ đã lưu hay chưa. Tải lại trang để kiểm tra.' }))
      if (answer.ok) onSaved({ done: answer.done, failed: answer.failed }, supplier ? supplierName(supplier) : null)
      else setError(answer.message)
    })

  const option = (s: SupplierChoice) => (
    <label key={s.id} className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm hover:bg-secondary', picked === s.id && 'bg-blue-50')}>
      <input type="radio" name="supplier" checked={picked === s.id} onChange={() => setPicked(s.id)} className="size-4 shrink-0 accent-primary" />
      <Code>{s.code}</Code>
      <span className="min-w-0 truncate" title={s.name}>
        {s.name}
      </span>
    </label>
  )

  return (
    <dialog
      ref={dialog}
      aria-label="Chọn nhà cung cấp"
      onCancel={(e) => {
        e.preventDefault()
        if (!pending) onClose()
      }}
      className="m-auto max-h-[92dvh] w-[min(56rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-2xl bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="font-display text-lg font-semibold">Gắn nhà cung cấp cho {products.length} sản phẩm</h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="Đóng" className="rounded-full p-1.5 hover:bg-secondary">
            <X className="size-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
          <div className="flex min-h-0 flex-col gap-2 border-b border-border p-4 md:border-b-0 md:border-r">
            <p className="text-sm font-semibold">1. Chọn nhà cung cấp</p>
            <label className="relative block">
              <span className="sr-only">Tìm nhà cung cấp</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Gõ tên hoặc ký hiệu" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary" />
            </label>
            <div className="max-h-52 min-h-0 flex-1 overflow-y-auto md:max-h-none">
              {fitting.length > 0 && <p className="px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">Đúng nhóm</p>}
              {fitting.map(option)}
              {others.length > 0 && <p className="px-2 pb-1 pt-3 text-xs font-medium text-muted-foreground">Nhóm khác</p>}
              {others.map(option)}
              {choices.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Không có nhà cung cấp nào khớp.</p>}
              {linked.length > 0 && !search && (
                <label className="mt-3 flex cursor-pointer items-center gap-2.5 border-t border-border px-2 py-2.5 text-sm">
                  <input type="radio" name="supplier" checked={removing} onChange={() => setPicked(REMOVE)} className="size-4 shrink-0 accent-primary" />
                  Bỏ nhà cung cấp đang gắn
                </label>
              )}
            </div>
            {canAddSupplier && (
              <a href="/admin/nha-cung-cap" target="_blank" rel="noopener" onClick={() => setAdding(true)} className="text-sm font-medium text-primary hover:underline">
                Chưa có trong danh sách? Thêm nhà cung cấp (mở tab mới)
              </a>
            )}
          </div>

          <div className="flex min-h-0 flex-col gap-2 p-4">
            <p className="text-sm font-semibold">2. Kiểm tra lại</p>
            <ul className="min-h-0 flex-1 divide-y divide-border md:overflow-y-auto">
              {products.map((p) => {
                const code = plans.find((x) => x.product === p)?.newCode
                return (
                  <li key={productKey(p)} className="flex items-start gap-2 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2">{p.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {PRODUCT_KIND_INFO[p.kind].label}
                        {p.supplierId && ` · đang gắn ${supplierName(byId.get(p.supplierId))}`}
                        {code && (
                          <>
                            {' '}
                            · sẽ cấp mã <Code>{code}</Code>
                          </>
                        )}
                      </p>
                    </div>
                    <button type="button" onClick={() => onDrop(p)} disabled={pending} aria-label={`Bỏ ${p.name} khỏi danh sách`} className="rounded-full p-1 text-muted-foreground hover:bg-secondary">
                      <X className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <div className="space-y-2 border-t border-border p-4">
          {newCodes > 0 && (
            <p className="rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900">
              {newCodes} khách sạn sẽ được cấp mã theo nhà cung cấp. Sau khi lưu, các khách sạn này <b>không đổi nhà cung cấp được nữa</b>.
            </p>
          )}
          {supplier && linked.some((p) => p.supplierId !== supplier.id) && (
            <p className="rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900">{linked.filter((p) => p.supplierId !== supplier.id).length} sản phẩm đang gắn nhà cung cấp khác sẽ đổi sang {supplierName(supplier)}.</p>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={pending} className="h-10 rounded-lg border border-border bg-background px-4 text-sm">
              Để sau
            </button>
            <button type="button" onClick={save} disabled={pending || changes === 0} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {pending ? 'Đang lưu…' : removing ? `Bỏ gắn ${changes} sản phẩm` : supplier ? `Gắn ${changes} sản phẩm cho ${supplier.code}` : 'Chọn nhà cung cấp trước'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
