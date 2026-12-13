'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CheckSquare, Trash2, X } from 'lucide-react'
import { MediaAssetCard } from '@/components/admin/media-asset-card'
import { MediaTrashDialog, type TrashDialogAsset } from '@/components/admin/media-trash-dialog'
import type { MediaAsset } from '@/modules/media/domain/types'

type Props = {
  assets: MediaAsset[]
  urls: (string | null)[]
  canEdit: boolean
  mode: 'library' | 'trash'
  /** Places using each photo (library view); missing id = unknown. */
  usageCounts?: Record<string, number>
  /** Shown in place of the grid when there are no assets. */
  empty: ReactNode
}

/**
 * Grid of the Media Library with the delete flow: "Xóa" on a card, or
 * "Chọn nhiều" to send up to one page of photos to the trash at once.
 */
export function MediaLibraryGrid({ assets, urls, canEdit, mode, usageCounts, empty }: Props) {
  const router = useRouter()
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [dialogAssets, setDialogAssets] = useState<TrashDialogAsset[] | null>(null)

  const toDialog = (asset: MediaAsset, i: number): TrashDialogAsset => ({ id: asset.id, filename: asset.originalFilename, url: urls[i] })
  const canBulk = mode === 'library' && canEdit && assets.length > 1

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function exitSelect() {
    setSelectMode(false)
    setSelected(new Set())
  }

  const unusedIds = usageCounts ? assets.filter((a) => usageCounts[a.id] === 0).map((a) => a.id) : []

  return (
    <>
      {canBulk && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {selectMode ? (
            <>
              <span className="font-medium text-foreground">Đã chọn {selected.size} ảnh</span>
              <button
                type="button"
                onClick={() => setSelected(new Set(assets.map((a) => a.id)))}
                className="rounded-lg border border-border px-3 py-1.5 hover:bg-secondary/60"
              >
                Chọn cả trang
              </button>
              {unusedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelected(new Set(unusedIds))}
                  className="rounded-lg border border-border px-3 py-1.5 hover:bg-secondary/60"
                >
                  Chọn ảnh chưa dùng ({unusedIds.length})
                </button>
              )}
              <button
                type="button"
                disabled={selected.size === 0}
                onClick={() => setDialogAssets(assets.flatMap((a, i) => (selected.has(a.id) ? [toDialog(a, i)] : [])))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-3 py-1.5 font-semibold text-white disabled:opacity-40"
              >
                <Trash2 className="size-4" /> Xóa ảnh đã chọn
              </button>
              <button type="button" onClick={exitSelect} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted-foreground hover:bg-secondary/60">
                <X className="size-4" /> Thôi chọn
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setSelectMode(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 hover:bg-secondary/60"
            >
              <CheckSquare className="size-4" /> Chọn nhiều để xóa
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {assets.map((asset, i) => (
          <MediaAssetCard
            key={asset.id}
            asset={asset}
            url={urls[i]}
            canEdit={canEdit}
            mode={mode}
            usageCount={usageCounts?.[asset.id]}
            selectMode={selectMode}
            selected={selected.has(asset.id)}
            onToggleSelect={() => toggle(asset.id)}
            onDelete={mode === 'library' && canEdit ? () => setDialogAssets([toDialog(asset, i)]) : undefined}
          />
        ))}
        {assets.length === 0 && empty}
      </div>

      {dialogAssets && (
        <MediaTrashDialog
          assets={dialogAssets}
          onClose={() => setDialogAssets(null)}
          onDone={() => {
            setDialogAssets(null)
            exitSelect()
            router.refresh()
          }}
        />
      )}
    </>
  )
}
