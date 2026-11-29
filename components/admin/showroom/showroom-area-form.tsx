'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { MVButton } from '@/components/mv/mv-button'
import { createShowroomAreaAction } from '@/app/admin/showroom/actions'
import { slugify } from '@/lib/showroom/showroom-form-codec'
import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

const INPUT = 'h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

export function ShowroomAreaForm({ websiteId, kind, nextPosition }: { websiteId: string; kind: ShowroomKind; nextPosition: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [region, setRegion] = useState('Miền Bắc')
  const [coverImage, setCoverImage] = useState('')

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await createShowroomAreaAction({
        websiteId,
        kind,
        name,
        slug: slugify(name),
        region: kind === 'HOTEL' ? region : undefined,
        coverImage: coverImage.trim() || undefined,
        position: nextPosition,
      })
      if (!result.ok) return setError(result.message)
      setName('')
      setCoverImage('')
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-center gap-2">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'CRUISE' ? 'VD: Vịnh Bái Tử Long' : 'VD: Đà Nẵng'} className={INPUT} />
      {kind === 'HOTEL' && (
        <select value={region} onChange={(e) => setRegion(e.target.value)} className={INPUT}>
          {['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      )}
      <input value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="Link ảnh bìa (không bắt buộc)" className={INPUT} />
      <MVButton type="submit" size="sm" variant="secondary" loading={pending}>
        Thêm khu vực
      </MVButton>
      {error && <p className="w-full text-sm text-destructive">{error}</p>}
    </form>
  )
}
