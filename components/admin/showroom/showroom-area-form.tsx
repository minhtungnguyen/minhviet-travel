'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { MVButton } from '@/components/mv/mv-button'
import { createShowroomAreaAction } from '@/app/admin/showroom/actions'
import { slugify } from '@/lib/showroom/showroom-form-codec'
import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'
import { CRUISE_REGIONS } from '@/lib/showroom/cruise-groups'

/** Hotels group areas by macro region; cruises by "Biển & vịnh" / "Sông" (brief item 15). */
export const AREA_REGION_OPTIONS: Record<ShowroomKind, readonly string[]> = {
  CRUISE: CRUISE_REGIONS,
  HOTEL: ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế'],
}

const INPUT = 'h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

export function ShowroomAreaForm({ websiteId, kind, nextPosition }: { websiteId: string; kind: ShowroomKind; nextPosition: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [region, setRegion] = useState<string>(AREA_REGION_OPTIONS[kind][0])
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
        region,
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
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'CRUISE' ? 'VD: Vịnh Bái Tử Long, Sông Hàn' : 'VD: Đà Nẵng'} className={INPUT} />
      <select value={region} onChange={(e) => setRegion(e.target.value)} className={INPUT} aria-label={kind === 'CRUISE' ? 'Nhóm' : 'Vùng'}>
        {AREA_REGION_OPTIONS[kind].map((r) => (
          <option key={r} value={r}>
            {kind === 'CRUISE' ? `Nhóm: ${r}` : r}
          </option>
        ))}
      </select>
      <input value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="Link ảnh bìa (không bắt buộc)" className={INPUT} />
      <MVButton type="submit" size="sm" variant="secondary" loading={pending}>
        Thêm khu vực
      </MVButton>
      {error && <p className="w-full text-sm text-destructive">{error}</p>}
    </form>
  )
}
