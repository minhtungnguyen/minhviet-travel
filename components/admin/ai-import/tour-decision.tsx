'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AlertTriangle, CheckCircle2, ExternalLink, Globe2, RotateCcw, ShieldAlert, XCircle } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { REASON_MIN } from '@/lib/pipelines/evaluate'
import { WRITE_MODE_LABEL, type TourGate } from '@/lib/ai-import/group-tours/decide'
import { AI_ITEM_STATUS_LABEL, type AiImportItem } from '@/lib/ai-import/item-model'

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

export type DecisionRights = {
  /** ai_import.approve and the job still waits for review. */
  editable: boolean
  /** Migration 0051 is on the server. */
  r2Ready: boolean
  /** ai_import.accept_incomplete + group_tour.publish. */
  canPublishNow: boolean
  /** The viewer uploaded these files and has no ai_import.self_approve. */
  blockedSelf: boolean
  /** Ticks changed on the page but not saved ("Lưu & tính lại"). */
  unsaved: boolean
}

type Props = {
  index: number
  name: string
  gate: TourGate
  item: AiImportItem | null
  rights: DecisionRights
  pending: boolean
  onImport: (mode: 'draft' | 'publish') => void
  onReject: (note: string) => void
}

function MissingList({ items, title }: { items: string[]; title: string }) {
  if (!items.length) return null
  return (
    <details className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-950">
      <summary className="cursor-pointer font-semibold">
        {title} ({items.length})
      </summary>
      <ul className="mt-2 list-disc space-y-0.5 pl-5">
        {items.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </details>
  )
}

/** Result of an import: link, published or draft, what was accepted as missing, the post-import check. */
function ImportedBox({ item }: { item: AiImportItem }) {
  const v = item.verification
  return (
    <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        <CheckCircle2 className="size-5" />
        {item.published ? 'Đã nhập và ĐĂNG lên web' : 'Đã nhập thành tour NHÁP'}
        {item.writeMode && !(item.published && item.writeMode === 'create_draft') && <span className="font-normal">({WRITE_MODE_LABEL[item.writeMode]})</span>}
        {item.targetTourId && (
          <Link href={`/admin/tour-ghep/${item.targetTourId}`} className="inline-flex items-center gap-1 underline">
            Mở tour <ExternalLink className="size-3.5" />
          </Link>
        )}
      </p>
      {item.publishRequested && !item.published && <p className="text-amber-900">Đã yêu cầu đăng nhưng chưa đăng được: tour đang ở dạng nháp, mở tour để đăng tay.</p>}
      {item.acceptedIncomplete && <MissingList items={item.missingItems} title="Đã chấp nhận đăng khi còn thiếu" />}
      {item.verifyStatus === 'ok' && <p className="text-xs">Kiểm tra sau nhập: tour đã lưu khớp với bản đã duyệt ({v?.checked ?? 0} mục).</p>}
      {item.verifyStatus === 'mismatch' && v && (
        <div className="space-y-2 rounded-lg border border-red-200 bg-white p-3 text-red-900">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4" /> Kiểm tra sau nhập: {v.mismatches.length} chỗ lệch so với bản đã duyệt (đã báo nhóm Vận hành)
          </p>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-red-100">
              {v.mismatches.map((m) => (
                <tr key={m.field}>
                  <td className="py-1 pr-2 font-semibold">{m.field}</td>
                  <td className="py-1 pr-2">Đã duyệt: {m.expected}</td>
                  <td className="py-1">Đã lưu: {m.got}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!item.verifyStatus && <p className="text-xs opacity-80">Chưa có kết quả kiểm tra sau nhập.</p>}
    </div>
  )
}

/**
 * "Quyết định tour này" (AI Import R2): import as a draft, import and publish
 * (top role, signs for what is missing), or reject with a reason.
 */
export function TourDecision({ index, name, gate, item, rights, pending, onImport, onReject }: Props) {
  const [note, setNote] = useState('')
  const [confirmMissing, setConfirmMissing] = useState(false)
  const [again, setAgain] = useState(false)

  if (item?.status === 'imported') return <ImportedBox item={item} />
  if (item?.status === 'importing') {
    return <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">Tour đang được nhập… Tải lại trang sau ít giây.</p>
  }

  const closedNote =
    item?.status === 'rejected' ? (
      <p className="rounded-xl border border-border bg-secondary/50 p-3 text-sm">
        <b>{AI_ITEM_STATUS_LABEL.rejected}:</b> {item.note}
      </p>
    ) : item?.status === 'failed' ? (
      <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
        <b>{AI_ITEM_STATUS_LABEL.failed}:</b> {item.error || 'không rõ lý do'}. Sửa rồi bấm nhập lại.
      </p>
    ) : null

  if (!rights.editable) return closedNote
  if (!rights.r2Ready) {
    return <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Chưa nhập được từng tour: máy chủ chưa chạy SQL 0051. Báo người quản trị.</p>
  }
  if (item?.status === 'rejected' && !again) {
    return (
      <div className="space-y-2">
        {closedNote}
        <button type="button" className="text-xs font-semibold text-mv-journey-blue hover:underline" onClick={() => setAgain(true)}>
          Quyết định lại tour này
        </button>
      </div>
    )
  }

  const missingWord = gate.missing.length > 0
  const draftBlocked = !gate.draft.ok ? gate.draft.reason : rights.unsaved ? 'Bấm "Lưu & tính lại" để lưu dấu đối chiếu trước.' : ''
  const publishBlocked = !gate.publish.ok ? gate.publish.reason : rights.unsaved ? 'Bấm "Lưu & tính lại" để lưu dấu đối chiếu trước.' : ''

  return (
    <div className="space-y-3 rounded-xl border-2 border-primary/20 bg-primary/5 p-4" data-testid={`decision-${index}`}>
      <p className="font-display text-base font-bold text-foreground">Quyết định tour {index + 1}</p>
      {closedNote}
      <p className="text-sm text-muted-foreground">
        Khi nhập: <b className="text-foreground">{WRITE_MODE_LABEL[gate.writeMode]}</b>
        {gate.match && (
          <>
            {' '}
            (trùng “{gate.match.name}”)
          </>
        )}
        .
      </p>
      {gate.leaks.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" /> {gate.leaks.length} chỗ lộ thông tin nhà cung cấp / chữ nội bộ: phải sửa chữ (không đánh dấu bỏ qua được).
        </p>
      )}
      <MissingList items={gate.missing} title="File nhà cung cấp còn thiếu" />
      {rights.blockedSelf ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Bạn đã tải file này lên nên không tự nhập được. Nhờ người duyệt khác (có thể từ chối nếu file sai).</p>
      ) : (
        <div className="flex flex-wrap items-start gap-3">
          <div className="space-y-1">
            <MVButton size="sm" loading={pending} disabled={Boolean(draftBlocked)} onClick={() => onImport('draft')}>
              <CheckCircle2 /> {item?.status === 'failed' ? 'Thử nhập lại thành nháp' : 'Nhập thành tour nháp'}
            </MVButton>
            {draftBlocked && <p className="max-w-xs text-xs text-muted-foreground">{draftBlocked}</p>}
          </div>
          {rights.canPublishNow && (
            <div className="space-y-1">
              <MVButton
                size="sm"
                variant="outline"
                loading={pending}
                disabled={Boolean(publishBlocked)}
                onClick={() => (missingWord ? setConfirmMissing(true) : onImport('publish'))}
              >
                <Globe2 /> {missingWord ? 'Chấp nhận thiếu, nhập và đăng' : 'Nhập và đăng'}
              </MVButton>
              {publishBlocked && publishBlocked !== draftBlocked && <p className="max-w-xs text-xs text-muted-foreground">{publishBlocked}</p>}
            </div>
          )}
        </div>
      )}
      {confirmMissing && (
        <div className="space-y-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950" role="alertdialog" aria-label="Xác nhận chấp nhận thiếu">
          <p>
            Tour “{name}” sẽ <b>hiện ngay trên web</b> dù file còn thiếu {gate.missing.length} mục. Phần thiếu được ẩn khỏi trang tour. Tên bạn, thời gian và danh sách thiếu được ghi lại.
          </p>
          <div className="flex flex-wrap gap-2">
            <MVButton
              size="sm"
              loading={pending}
              onClick={() => {
                setConfirmMissing(false)
                onImport('publish')
              }}
            >
              <Globe2 /> Tôi chấp nhận, nhập và đăng
            </MVButton>
            <MVButton size="sm" variant="outline" onClick={() => setConfirmMissing(false)}>
              Thôi
            </MVButton>
          </div>
        </div>
      )}
      {item?.status === 'rejected' ? (
        <MVButton variant="outline" size="sm" onClick={() => setAgain(false)}>
          <RotateCcw /> Giữ từ chối
        </MVButton>
      ) : (
        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
          <label className="min-w-56 flex-1 space-y-1 text-sm">
            <span className="font-semibold">Lý do từ chối tour này</span>
            <input className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: tuyến này không bán" />
          </label>
          <MVButton variant="danger" size="sm" loading={pending} disabled={note.trim().length < REASON_MIN} onClick={() => onReject(note)}>
            <XCircle /> Từ chối tour
          </MVButton>
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Mỗi tour chỉ nhập được một lần; bấm hai lần hay hai người cùng bấm cũng không tạo trùng.</p>
    </div>
  )
}
