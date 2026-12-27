'use client'

import { LargePhotoOption } from '@/components/admin/content-editor/media-picker'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { UPLOAD_CONCURRENCY, runWithLimit, uploadFileToLibrary } from '@/components/admin/content-editor/media-upload'
import { cn } from '@/lib/utils'

type Row = { key: string; name: string; state: 'waiting' | 'uploading' | 'done' | 'error'; message?: string }

/**
 * Admin → Media upload: choose or drop many files at once. They upload in
 * parallel (UPLOAD_CONCURRENCY at a time), each with its own status; a
 * file that fails (too large, network) never stops the others.
 */
export function MediaUploadForm({ folderId, maxUploadSizeMb }: { folderId?: string; maxUploadSizeMb: number }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC')
  const [rows, setRows] = useState<Row[]>([])
  const [dragging, setDragging] = useState(false)
  const [large, setLarge] = useState(false)
  const uploading = rows.some((r) => r.state === 'waiting' || r.state === 'uploading')

  async function handleFiles(list: FileList | null | undefined) {
    const files = Array.from(list ?? []).filter((f) => f.size > 0)
    if (!files.length) return
    const batch: Row[] = files.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, name: f.name, state: 'waiting' }))
    setRows((prev) => [...prev.filter((r) => r.state !== 'done'), ...batch])
    const update = (key: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
    await runWithLimit(files, UPLOAD_CONCURRENCY, async (file, i) => {
      const key = batch[i].key
      update(key, { state: 'uploading' })
      try {
        await uploadFileToLibrary(file, { visibility, folderId, maxMb: maxUploadSizeMb, imagesOnly: false, photoSize: large ? 'large' : 'normal' })
        update(key, { state: 'done' })
      } catch (e) {
        update(key, { state: 'error', message: e instanceof Error ? e.message : 'Lỗi không rõ' })
      }
    })
    if (inputRef.current) inputRef.current.value = ''
    router.refresh()
  }

  const done = rows.filter((r) => r.state === 'done').length
  const failed = rows.filter((r) => r.state === 'error').length

  return (
    <div
      className={cn('space-y-3 rounded-xl border border-dashed border-border bg-secondary/20 p-4', dragging && 'border-mv-journey-blue bg-mv-journey-blue/5')}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        void handleFiles(e.dataTransfer.files)
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as 'PUBLIC' | 'PRIVATE')}
          className="h-11 rounded-lg border border-border bg-background px-3 text-sm"
        >
          <option value="PUBLIC">Công khai</option>
          <option value="PRIVATE">Riêng tư</option>
        </select>
        <input ref={inputRef} type="file" multiple onChange={(e) => void handleFiles(e.target.files)} className="hidden" id="media-upload-input" />
        <MVButton type="button" size="sm" loading={uploading} onClick={() => inputRef.current?.click()}>
          <Upload className="size-4" />
          Tải tệp lên
        </MVButton>
        <span className="text-xs text-muted-foreground">
          Chọn hoặc kéo thả nhiều tệp cùng lúc. Mỗi tệp tối đa {maxUploadSizeMb}MB.
          {visibility === 'PUBLIC' && <LargePhotoOption checked={large} onChange={setLarge} disabled={uploading} />}
        </span>
      </div>
      {rows.length > 0 && (
        <div className="space-y-1 text-xs">
          <p className="font-medium">
            Đã tải {done}/{rows.length} tệp{failed ? `, ${failed} tệp lỗi` : ''}
          </p>
          {rows.map((r) => (
            <p key={r.key} className="flex items-center gap-2">
              {r.state === 'done' ? (
                <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
              ) : r.state === 'error' ? (
                <AlertCircle className="size-3.5 shrink-0 text-destructive" />
              ) : (
                <Loader2 className={cn('size-3.5 shrink-0', r.state === 'uploading' && 'animate-spin')} />
              )}
              <span className="truncate">{r.name}</span>
              <span className={cn('ml-auto shrink-0', r.state === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
                {r.state === 'waiting' ? 'Chờ' : r.state === 'uploading' ? 'Đang tải' : r.state === 'done' ? 'Xong' : r.message}
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
