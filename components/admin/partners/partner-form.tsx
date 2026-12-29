'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { ImageField, type ImageValue } from '@/components/admin/content-editor/media-picker'
import { PartnerLogo } from '@/components/partners/partner-logo'
import { deletePartnerAction, savePartnerAction } from '@/app/admin/doi-tac/actions'
import type { AdminPartner } from '@/app/admin/doi-tac/load'
import { CATEGORY_LABEL, PARTNER_CATEGORIES, type PartnerCategory } from '@/lib/partners/partners'
import { cn } from '@/lib/utils'

const INPUT =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-mv-journey-blue focus:outline-none disabled:opacity-60'

export function PartnerForm({ initial, canManage }: { initial: AdminPartner | null; canManage: boolean }) {
  const router = useRouter()
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState<PartnerCategory>(initial?.category ?? 'AIRLINE')
  const [logo, setLogo] = useState<ImageValue | null>(initial?.logoUrl ? { src: initial.logoUrl, alt: initial.name } : null)
  const [websiteUrl, setWebsiteUrl] = useState(initial?.websiteUrl ?? '')
  const [showOnHome, setShowOnHome] = useState(initial?.showOnHome ?? true)
  const [isActive, setIsActive] = useState(initial?.isActive ?? true)
  const [position, setPosition] = useState(initial?.position ?? 0)
  const [errors, setErrors] = useState<Map<string, string>>(new Map())
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const readOnly = !canManage

  const save = () =>
    start(async () => {
      setMessage(null)
      const result = await savePartnerAction(initial?.id ?? null, {
        name,
        category,
        logoUrl: logo?.src ?? '',
        websiteUrl,
        showOnHome,
        position,
        isActive,
      })
      if (!result.ok) {
        setErrors(new Map((result.errors ?? []).map((e) => [e.path, e.message])))
        return setMessage({ ok: false, text: result.message })
      }
      setErrors(new Map())
      setMessage({ ok: true, text: result.message })
      if (!initial && result.id) router.replace(`/admin/doi-tac/${result.id}`)
      else router.refresh()
    })

  const remove = () =>
    start(async () => {
      if (!initial || !window.confirm(`Chuyển ${initial.name} vào Thùng rác? Logo mất khỏi web ngay, khôi phục được trong Thùng rác.`)) return
      const result = await deletePartnerAction(initial.id)
      if (!result.ok) return setMessage({ ok: false, text: result.message })
      router.replace('/admin/doi-tac')
    })

  return (
    <div className="max-w-3xl space-y-5 pb-24">
      <div>
        <Link href="/admin/doi-tac" className="text-xs text-muted-foreground hover:underline">
          ← Đối tác
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-foreground">{initial ? initial.name : 'Thêm đối tác'}</h1>
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_220px_100px]">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Tên đối tác</span>
            <input className={INPUT} value={name} disabled={readOnly} onChange={(e) => setName(e.target.value)} />
            {errors.get('name') && <span className="mt-1 block text-xs text-destructive">{errors.get('name')}</span>}
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Nhóm</span>
            <select className={INPUT} value={category} disabled={readOnly} onChange={(e) => setCategory(e.target.value as PartnerCategory)}>
              {PARTNER_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Thứ tự</span>
            <input type="number" min={0} max={999} className={INPUT} value={position} disabled={readOnly} onChange={(e) => setPosition(Number(e.target.value) || 0)} />
          </label>
        </div>

        <ImageField label="Logo (nên dùng SVG hoặc PNG nền trong suốt, logo chính thức của hãng)" value={logo} optional readOnly={readOnly} onChange={setLogo} />
        {errors.get('logoUrl') && <p className="text-xs text-destructive">{errors.get('logoUrl')}</p>}

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Trang web của đối tác (không bắt buộc)</span>
          <input className={INPUT} value={websiteUrl} disabled={readOnly} placeholder="https://…" onChange={(e) => setWebsiteUrl(e.target.value)} />
          {errors.get('websiteUrl') && <span className="mt-1 block text-xs text-destructive">{errors.get('websiteUrl')}</span>}
        </label>

        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4" checked={showOnHome} disabled={readOnly} onChange={(e) => setShowOnHome(e.target.checked)} />
            Hiện ở dải logo Trang chủ
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4" checked={isActive} disabled={readOnly} onChange={(e) => setIsActive(e.target.checked)} />
            Hiện trên web
          </label>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Xem trước (rê chuột để thấy màu gốc)</p>
          <div className="flex gap-3">
            <div className="w-44 rounded-xl border border-border bg-mv-cream">
              <PartnerLogo partner={{ id: 'preview', name: name || 'Tên đối tác', category, logoUrl: logo?.src || null, websiteUrl: null, showOnHome, position }} />
            </div>
          </div>
        </div>
      </section>

      {canManage && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-3">
            {message && (
              <p className={cn('flex items-center gap-1.5 text-sm', message.ok ? 'text-emerald-700' : 'text-destructive')}>
                {message.ok ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />} {message.text}
              </p>
            )}
            <div className="ml-auto flex gap-2">
              {initial && (
                <MVButton type="button" variant="outline" size="sm" disabled={pending} onClick={remove}>
                  <Trash2 className="size-4" /> Xóa
                </MVButton>
              )}
              <MVButton type="button" size="sm" loading={pending} onClick={save}>
                Lưu đối tác
              </MVButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
