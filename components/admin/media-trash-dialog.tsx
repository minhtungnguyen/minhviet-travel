'use client'

import { useEffect, useRef, useState } from 'react'
import { isLibraryImage } from '@/lib/media/optimized-image'
import Link from 'next/link'
import Image from 'next/image'
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Trash2, X } from 'lucide-react'
import { getAssetUsagesAction, trashAssetsAction } from '@/app/admin/media/actions'
import type { MediaUsage } from '@/modules/media/application/media-usage'
import type { TrashResult } from '@/modules/media/application/media.service'

export type TrashDialogAsset = { id: string; filename: string; url: string | null }

type Phase =
  | { step: 'checking' }
  | { step: 'check_failed'; message: string }
  | { step: 'ready'; usages: Record<string, MediaUsage[]> }
  | { step: 'saving'; usages: Record<string, MediaUsage[]> }
  | { step: 'save_failed'; usages: Record<string, MediaUsage[]>; message: string }
  | { step: 'done'; results: TrashResult[] }

/**
 * Confirm dialog of the Media Library delete flow. Asks the server where
 * each photo is used, lists those places with a link to replace the photo,
 * and only offers to move the unused ones to the trash. The server checks
 * again on delete, so a photo put on a page in the meantime is still kept.
 */
export function MediaTrashDialog({ assets, onClose, onDone }: { assets: TrashDialogAsset[]; onClose: () => void; onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>({ step: 'checking' })
  const closeRef = useRef<HTMLButtonElement>(null)
  const single = assets.length === 1

  useEffect(() => {
    let cancelled = false
    getAssetUsagesAction(assets.map((a) => a.id)).then((result) => {
      if (cancelled) return
      setPhase(result.ok ? { step: 'ready', usages: result.usages } : { step: 'check_failed', message: result.message })
    })
    return () => {
      cancelled = true
    }
  }, [assets])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.step])

  function finish() {
    if (phase.step === 'saving') return
    if (phase.step === 'done') onDone()
    else onClose()
  }

  const usages = 'usages' in phase ? phase.usages : {}
  const used = assets.filter((a) => (usages[a.id]?.length ?? 0) > 0)
  const free = assets.filter((a) => usages[a.id] && usages[a.id].length === 0)

  async function confirm() {
    if (phase.step !== 'ready' && phase.step !== 'save_failed') return
    const current = phase.usages
    setPhase({ step: 'saving', usages: current })
    const result = await trashAssetsAction(free.map((a) => a.id))
    if (!result.ok) {
      setPhase({ step: 'save_failed', usages: current, message: result.message })
      return
    }
    setPhase({ step: 'done', results: result.results })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-trash-title"
      onClick={(e) => e.target === e.currentTarget && finish()}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-card shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id="media-trash-title" className="font-display text-lg font-bold text-foreground">
            {single ? 'Xóa ảnh' : `Xóa ${assets.length} ảnh đã chọn`}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={finish}
            disabled={phase.step === 'saving'}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary/60 disabled:opacity-40"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {single && (
            <div className="flex items-center gap-3">
              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-secondary/40">
                {assets[0].url && <Image src={assets[0].url} alt="" fill sizes="64px" className="object-cover" unoptimized={!isLibraryImage(assets[0].url)} />}
              </div>
              <p className="min-w-0 break-words font-medium text-foreground">{assets[0].filename}</p>
            </div>
          )}

          {phase.step === 'checking' && (
            <p className="flex items-center gap-2 text-muted-foreground" role="status">
              <Loader2 className="size-4 animate-spin" /> Đang kiểm tra ảnh đang được dùng ở đâu trên website…
            </p>
          )}

          {phase.step === 'check_failed' && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">
              Không kiểm tra được nơi dùng ảnh nên chưa thể xóa (để tránh làm vỡ ảnh trên web). Thử lại sau ít phút.
              <span className="mt-1 block text-xs opacity-80">{phase.message}</span>
            </p>
          )}

          {(phase.step === 'ready' || phase.step === 'saving' || phase.step === 'save_failed') && (
            <>
              {used.length > 0 && (
                <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
                  <p className="flex items-start gap-2 font-semibold">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    {single ? 'Ảnh này đang được dùng nên chưa xóa được.' : `${used.length} ảnh đang được dùng nên sẽ được giữ lại.`}
                  </p>
                  <p className="text-xs">Mở từng nơi dưới đây, thay bằng ảnh khác rồi quay lại xóa. Như vậy ảnh trên website không bị vỡ.</p>
                  <ul className="space-y-2">
                    {used.map((asset) => (
                      <li key={asset.id}>
                        {!single && <p className="truncate text-xs font-semibold">{asset.filename}</p>}
                        <ul className="mt-1 space-y-1">
                          {usages[asset.id].map((u, i) => (
                            <li key={i} className="flex items-start justify-between gap-2 rounded-md bg-white/70 px-2 py-1.5">
                              <span className="min-w-0">
                                <span className="block break-words font-medium">{u.label}</span>
                                <span className="block text-xs text-amber-900/80">{u.detail}</span>
                              </span>
                              {u.href && (
                                <Link
                                  href={u.href}
                                  target="_blank"
                                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-primary hover:underline"
                                >
                                  Mở để thay ảnh <ExternalLink className="size-3" />
                                </Link>
                              )}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {free.length > 0 && (
                <p className="text-foreground">
                  {single ? 'Ảnh này không được dùng ở đâu trên website.' : `${free.length} ảnh không được dùng ở đâu.`} Chuyển vào{' '}
                  <strong>Thùng rác</strong>? Ảnh sẽ không còn trong Thư viện và bộ chọn ảnh, nhưng có thể <strong>khôi phục</strong> bất cứ lúc nào
                  trong tab Thùng rác. File gốc vẫn được giữ.
                </p>
              )}

              {phase.step === 'save_failed' && (
                <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">
                  Chưa xóa được: {phase.message}
                </p>
              )}
            </>
          )}

          {phase.step === 'done' && <DoneSummary results={phase.results} />}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">
          {phase.step === 'done' ? (
            <button type="button" onClick={finish} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
              Xong
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={finish}
                disabled={phase.step === 'saving'}
                className="h-10 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-secondary/60 disabled:opacity-40"
              >
                {free.length === 0 && phase.step !== 'checking' ? 'Đóng' : 'Hủy'}
              </button>
              {free.length > 0 && (
                <button
                  type="button"
                  onClick={confirm}
                  disabled={phase.step === 'saving'}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-destructive px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {phase.step === 'saving' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                  {single ? 'Chuyển vào thùng rác' : `Chuyển ${free.length} ảnh vào thùng rác`}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function DoneSummary({ results }: { results: TrashResult[] }) {
  const trashed = results.filter((r) => r.outcome === 'trashed').length
  const already = results.filter((r) => r.outcome === 'already_trashed').length
  const blocked = results.filter((r) => r.outcome === 'in_use')
  const missing = results.filter((r) => r.outcome === 'not_found').length
  return (
    <div className="space-y-2" role="status">
      {trashed > 0 && (
        <p className="flex items-center gap-2 font-semibold text-emerald-700">
          <CheckCircle2 className="size-5" /> Đã chuyển {trashed} ảnh vào Thùng rác.
        </p>
      )}
      {already > 0 && <p className="text-muted-foreground">{already} ảnh đã ở trong Thùng rác từ trước.</p>}
      {missing > 0 && <p className="text-muted-foreground">{missing} ảnh không còn tồn tại.</p>}
      {blocked.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
          <p className="font-semibold">Giữ lại {blocked.length} ảnh vì vừa được gắn vào nội dung:</p>
          <ul className="mt-1 list-disc pl-5 text-xs">
            {blocked.map((r) => (
              <li key={r.id}>
                {r.filename}: {r.usages.map((u) => u.label).join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
