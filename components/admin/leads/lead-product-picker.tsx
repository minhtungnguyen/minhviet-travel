'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Package, Pencil, X } from 'lucide-react'
import { setLeadProductAction } from '@/app/admin/leads/actions'
import { PRODUCT_TYPE_LABEL, PRODUCT_TYPES, productTagKey, type ProductOption } from '@/lib/product-tags/product-ref'
import { cn } from '@/lib/utils'

const btn = 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 disabled:opacity-50'

/**
 * "Sản phẩm" of a lead (migration 0070). Set by itself when the form was
 * sent from a product page; staff can fix it, so a won lead counts for the
 * "Được đặt nhiều" tag of the right product.
 */
export function LeadProductPicker({ leadId, productType, productKey, options }: { leadId: string; productType: string; productKey: string; options: ProductOption[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const current = productType && productKey ? productTagKey(productType, productKey) : ''
  const [value, setValue] = useState(current)
  const byKey = useMemo(() => new Map(options.map((o) => [productTagKey(o.type, o.key), o])), [options])
  const found = current ? byKey.get(current) : undefined

  const save = (next: string) =>
    start(async () => {
      const [t = '', ...rest] = next.split(':')
      const r = await setLeadProductAction(leadId, t, rest.join(':'))
      setMessage(r.ok ? '' : r.message)
      if (r.ok) {
        setOpen(false)
        router.refresh()
      }
    })

  if (!open) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 text-xs">
        <Package className="size-3.5 text-mv-journey-blue" aria-hidden />
        <span className="font-semibold text-foreground">Sản phẩm:</span>
        {current ? (
          <span className="inline-flex items-center gap-1 text-foreground">
            {found?.name ?? productKey}
            <span className="text-muted-foreground">({PRODUCT_TYPE_LABEL[productType as keyof typeof PRODUCT_TYPE_LABEL] ?? productType})</span>
            {found?.path && (
              <a href={found.path} target="_blank" rel="noopener" className="text-mv-journey-blue" aria-label="Mở trang sản phẩm">
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </span>
        ) : (
          <span className="text-muted-foreground">chưa gắn</span>
        )}
        <button type="button" onClick={() => setOpen(true)} className={cn(btn, 'bg-white text-mv-journey-blue ring-mv-journey-blue/30')}>
          <Pencil className="size-3.5" /> {current ? 'Đổi' : 'Gắn sản phẩm'}
        </button>
        {message && <span className="text-red-700">{message}</span>}
      </span>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <select value={value} disabled={pending} onChange={(e) => setValue(e.target.value)} className="max-w-[22rem] rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-semibold">
        <option value="">Không gắn sản phẩm</option>
        {current && !found && <option value={current}>{productKey} (không còn trên web)</option>}
        {PRODUCT_TYPES.map((type) => {
          const group = options.filter((o) => o.type === type)
          return group.length > 0 ? (
            <optgroup key={type} label={PRODUCT_TYPE_LABEL[type]}>
              {group.map((o) => (
                <option key={o.key} value={productTagKey(o.type, o.key)}>
                  {o.name}
                </option>
              ))}
            </optgroup>
          ) : null
        })}
      </select>
      <button type="button" disabled={pending} onClick={() => save(value)} className={cn(btn, 'bg-mv-journey-blue text-white ring-mv-journey-blue')}>
        <Check className="size-3.5" /> Lưu
      </button>
      <button type="button" disabled={pending} onClick={() => setOpen(false)} className={cn(btn, 'bg-white text-foreground ring-border')}>
        <X className="size-3.5" /> Hủy
      </button>
      {message && <span className="text-red-700">{message}</span>}
    </span>
  )
}
