'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { OctagonX, Play } from 'lucide-react'
import { setAiSwitchAction } from '@/app/admin/ai-hub/switch-actions'

/** Turning off asks once more, with room for the reason staff will read; turning on is one press. */
function Confirm({ question, busy, onYes, onNo }: { question: string; busy: boolean; onYes: (reason: string) => void; onNo: () => void }) {
  const [reason, setReason] = useState('')
  return (
    <form
      className="w-full space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-left text-sm text-red-900"
      onSubmit={(e) => {
        e.preventDefault()
        onYes(reason)
      }}
    >
      <p className="font-semibold">{question}</p>
      <label className="block text-xs">
        Lý do (nhân viên sẽ đọc được)
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Ví dụ: đang kiểm tra lại giá" className="mt-1 w-full rounded-md border border-red-200 bg-white px-2.5 py-2 text-sm text-foreground" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? 'Đang lưu…' : 'Đúng, tắt'}
        </button>
        <button type="button" onClick={onNo} className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-900">
          Thôi
        </button>
      </div>
    </form>
  )
}

function useSwitch(aiKey: string) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const set = (on: boolean, reason = '') =>
    start(async () => {
      const r = await setAiSwitchAction(aiKey, on, reason)
      setError(r.ok ? '' : r.message)
      if (r.ok) setAsking(false)
      router.refresh()
    })
  return { busy, asking, setAsking, error, set }
}

export function WorkerSwitch({ aiKey, name, on }: { aiKey: string; name: string; on: boolean }) {
  const s = useSwitch(aiKey)
  if (s.asking) return <Confirm question={`Tắt ${name}?`} busy={s.busy} onYes={(r) => s.set(false, r)} onNo={() => s.setAsking(false)} />
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${name}: ${on ? 'đang bật' : 'đang tắt'}`}
        disabled={s.busy}
        onClick={() => (on ? s.setAsking(true) : s.set(true))}
        className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-foreground disabled:opacity-60"
      >
        <span aria-hidden className={`relative h-5 w-9 rounded-full transition-colors ${on ? 'bg-emerald-600' : 'bg-slate-400'}`}>
          <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-[left] ${on ? 'left-4.5' : 'left-0.5'}`} />
        </span>
        {on ? 'Bật' : 'Tắt'}
      </button>
      {s.error && <span className="text-xs text-red-700">{s.error}</span>}
    </span>
  )
}

export function StopAll({ stopped }: { stopped: boolean }) {
  const s = useSwitch('all')
  if (s.asking) return <Confirm question="Dừng tất cả AI? Mọi AI ngừng gọi Claude ngay, kể cả lượt chạy tự động. Lượt đang chạy dở sẽ chạy nốt." busy={s.busy} onYes={(r) => s.set(false, r)} onNo={() => s.setAsking(false)} />
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={s.busy}
        onClick={() => (stopped ? s.set(true) : s.setAsking(true))}
        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${stopped ? 'bg-emerald-600 text-white' : 'border border-red-300 bg-white text-red-700 hover:bg-red-50'}`}
      >
        {stopped ? <Play className="size-4" aria-hidden /> : <OctagonX className="size-4" aria-hidden />}
        {stopped ? 'Cho AI chạy lại' : 'Dừng tất cả AI'}
      </button>
      {s.error && <span className="text-sm text-red-700">{s.error}</span>}
    </span>
  )
}
