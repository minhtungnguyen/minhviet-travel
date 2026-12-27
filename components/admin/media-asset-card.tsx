'use client'

import { useState } from 'react'
import { isLibraryImage } from '@/lib/media/optimized-image'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Check, FileIcon, Pencil, Loader2, RotateCcw, Trash2 } from 'lucide-react'
import { restoreAssetAction, updateAssetAction } from '@/app/admin/media/actions'
import type { MediaAsset } from '@/modules/media/domain/types'

type Props = {
  asset: MediaAsset
  url: string | null
  canEdit: boolean
  /** 'trash' = card in the Thùng rác tab (restore instead of edit/delete). */
  mode?: 'library' | 'trash'
  /** How many places use this photo; undefined = unknown (check failed or not loaded). */
  usageCount?: number
  selectMode?: boolean
  selected?: boolean
  onToggleSelect?: () => void
  onDelete?: () => void
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function MediaAssetCard({ asset, url, canEdit, mode = 'library', usageCount, selectMode, selected, onToggleSelect, onDelete }: Props) {
  const router = useRouter()
  const [restoring, setRestoring] = useState(false)
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [altText, setAltText] = useState(asset.altText ?? '')
  const [caption, setCaption] = useState(asset.caption ?? '')
  const [credit, setCredit] = useState(asset.credit ?? '')
  const [copyrightInfo, setCopyrightInfo] = useState(asset.copyrightInfo ?? '')

  const isImage = asset.mimeType.startsWith('image/')
  const sizeLabel = asset.fileSizeBytes >= 1024 * 1024
    ? `${(asset.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.round(asset.fileSizeBytes / 1024)} KB`

  async function handleSave() {
    setSaving(true)
    setError(null)
    const result = await updateAssetAction(asset.id, {
      altText: altText || null,
      caption: caption || null,
      credit: credit || null,
      copyrightInfo: copyrightInfo || null,
    })
    setSaving(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setEditing(false)
    router.refresh()
  }

  async function handleRestore() {
    setRestoring(true)
    setRestoreMessage(null)
    const result = await restoreAssetAction(asset.id)
    setRestoring(false)
    if (!result.ok) {
      setRestoreMessage(result.message)
      return
    }
    if (result.outcome === 'not_found') {
      setRestoreMessage('Không tìm thấy ảnh này nữa.')
      return
    }
    router.refresh()
  }

  return (
    <div className={`overflow-hidden rounded-xl border bg-card ${selected ? 'border-primary ring-2 ring-primary/40' : 'border-border'}`}>
      <div className={`relative flex aspect-square items-center justify-center bg-secondary/30 ${mode === 'trash' ? 'opacity-70' : ''}`}>
        {isImage && url ? (
          <Image src={url} alt={asset.altText ?? asset.originalFilename} fill sizes="200px" className="object-cover" unoptimized={!isLibraryImage(url)} />
        ) : (
          <FileIcon className="size-8 text-muted-foreground" />
        )}
        {mode === 'library' && usageCount !== undefined && (
          <span
            className={`absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm ${
              usageCount > 0 ? 'bg-emerald-600 text-white' : 'bg-white/90 text-slate-700'
            }`}
          >
            {usageCount > 0 ? `Đang dùng · ${usageCount} nơi` : 'Chưa dùng'}
          </span>
        )}
        {selectMode && (
          <button
            type="button"
            onClick={onToggleSelect}
            aria-pressed={selected}
            aria-label={`${selected ? 'Bỏ chọn' : 'Chọn'} ${asset.originalFilename}`}
            className="absolute inset-0 flex items-start justify-end p-1.5 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span
              className={`flex size-6 items-center justify-center rounded-md border-2 shadow-sm ${
                selected ? 'border-primary bg-primary text-primary-foreground' : 'border-white bg-black/25'
              }`}
            >
              {selected && <Check className="size-4" />}
            </span>
          </button>
        )}
      </div>
      <div className="p-2">
        <p className="truncate text-xs font-medium text-foreground" title={asset.originalFilename}>
          {asset.originalFilename}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {asset.visibility === 'PUBLIC' ? 'Công khai' : 'Riêng tư'} · {sizeLabel}
          {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
        </p>
        {mode === 'trash' && asset.deletedAt && <p className="text-[11px] text-muted-foreground">Đã xóa {formatDate(asset.deletedAt)}</p>}
        {mode === 'library' && canEdit && !selectMode && (
          <div className="mt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <Pencil className="size-3" />
              {editing ? 'Đóng' : 'Sửa metadata'}
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                aria-label={`Xóa ${asset.originalFilename}`}
                className="flex items-center gap-1 rounded px-1 text-[11px] font-semibold text-destructive hover:underline"
              >
                <Trash2 className="size-3" />
                Xóa
              </button>
            )}
          </div>
        )}
        {mode === 'trash' && canEdit && (
          <button
            type="button"
            onClick={handleRestore}
            disabled={restoring}
            className="mt-1.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-border text-xs font-semibold text-foreground hover:bg-secondary/60 disabled:opacity-50"
          >
            {restoring ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
            Khôi phục
          </button>
        )}
        {restoreMessage && (
          <p role="alert" className="mt-1 text-[11px] text-destructive">
            {restoreMessage}
          </p>
        )}
      </div>

      {editing && mode === 'library' && (
        <div className="space-y-2 border-t border-border p-3">
          {error && <p className="text-xs text-destructive">{error}</p>}
          <input
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Alt text"
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs"
          />
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Caption"
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs"
          />
          <input
            type="text"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="Credit (nguồn ảnh)"
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs"
          />
          <input
            type="text"
            value={copyrightInfo}
            onChange={(e) => setCopyrightInfo(e.target.value)}
            placeholder="Copyright"
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Lưu
          </button>
        </div>
      )}
    </div>
  )
}
