'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { ImageField, type ImageValue } from '@/components/admin/content-editor/media-picker'
import { updateShowroomAreaAction } from '@/app/admin/showroom/actions'
import { AREA_REGION_OPTIONS } from '@/components/admin/showroom/showroom-area-form'
import type { ShowroomArea, ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

/**
 * Edit an existing area: name, group (Biển & vịnh / Sông, or Miền for
 * hotels), short description, cover photo and order. The slug never
 * changes, since it is the #anchor other pages link to.
 */
function AreaEditForm({ area, websiteId, kind, onDone }: { area: ShowroomArea; websiteId: string; kind: ShowroomKind; onDone: () => void }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState(area.name)
  const options = AREA_REGION_OPTIONS[kind]
  const [region, setRegion] = useState(area.region ?? options[0])
  const [description, setDescription] = useState(area.description ?? '')
  const [cover, setCover] = useState<ImageValue | null>(area.coverImage ? { src: area.coverImage, alt: area.name } : null)
  const [position, setPosition] = useState(area.position)

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await updateShowroomAreaAction(area.id, {
        websiteId,
        name,
        region,
        description: description.trim() || undefined,
        coverImage: cover?.src.trim() || undefined,
        position,
      })
      if (!result.ok) return setError(result.message)
      onDone()
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="mt-3 grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2">
      <label className="text-xs text-muted-foreground">
        Tên
        <input required value={name} onChange={(e) => setName(e.target.value)} className={`${INPUT} mt-1 text-foreground`} />
      </label>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <label className="text-xs text-muted-foreground">
          {kind === 'CRUISE' ? 'Nhóm' : 'Vùng'}
          <select value={region} onChange={(e) => setRegion(e.target.value)} className={`${INPUT} mt-1 text-foreground`}>
            {[...new Set([...options, region])].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          Thứ tự
          <input type="number" value={position} onChange={(e) => setPosition(Number(e.target.value) || 0)} className={`${INPUT} mt-1 text-foreground`} />
        </label>
      </div>
      <label className="text-xs text-muted-foreground sm:col-span-2">
        Giới thiệu ngắn (hiện trên ảnh bìa hoặc thẻ tuyến sông)
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </label>
      <div className="sm:col-span-2">
        <ImageField label="Ảnh bìa" value={cover} onChange={setCover} optional />
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <MVButton type="submit" size="sm" loading={pending}>
          Lưu khu vực
        </MVButton>
        <MVButton type="button" size="sm" variant="ghost" onClick={onDone}>
          Hủy
        </MVButton>
        {error && <p className="w-full text-sm text-destructive">{error}</p>}
      </div>
    </form>
  )
}

export function ShowroomAreaList({ areas, websiteId, kind, canManage }: { areas: ShowroomArea[]; websiteId: string; kind: ShowroomKind; canManage: boolean }) {
  const [editing, setEditing] = useState<string | null>(null)
  const editingArea = areas.find((area) => area.id === editing)
  return (
    <div>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm">
        {areas.map((area) => (
          <li key={area.id}>
            <button
              type="button"
              disabled={!canManage}
              onClick={() => setEditing(editing === area.id ? null : area.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 hover:border-primary disabled:cursor-default disabled:hover:border-border aria-pressed:border-primary aria-pressed:bg-primary/5"
              aria-pressed={editing === area.id}
            >
              {area.region ? <span className="text-muted-foreground">{area.region} ·</span> : null}
              {area.name}
              {canManage && <Pencil className="size-3 text-muted-foreground" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
      {editingArea && <AreaEditForm key={editingArea.id} area={editingArea} websiteId={websiteId} kind={kind} onDone={() => setEditing(null)} />}
    </div>
  )
}
