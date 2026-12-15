'use client'

import { useState, useTransition } from 'react'
import { Lock } from 'lucide-react'
import { moveAiImportFilesAction } from '@/app/admin/nhap-ai/move-files-action'
import { cn } from '@/lib/utils'

/** SUPER_ADMIN only: one-time move of old AI Import files into the locked bucket (owner 15/12/2026). */
export function MoveLegacyFilesCard() {
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm">
      <Lock className="h-4 w-4 text-primary" />
      <p className="min-w-0 flex-1 text-muted-foreground">
        File gốc của nhà cung cấp nay lưu ở <b className="text-foreground">kho khóa</b> (chỉ máy chủ mở, link tạm vài phút). File của các lần nhập trước
        còn ở kho cũ: bấm để chuyển. Mỗi file được sao chép, so khớp, rồi mới xóa bản cũ. Chạy lại không sao.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setResult(await moveAiImportFilesAction()))}
        className="h-9 rounded-lg border border-border px-3 font-medium disabled:opacity-60"
      >
        {pending ? 'Đang chuyển...' : 'Chuyển file cũ sang kho khóa'}
      </button>
      {result && <p className={cn('w-full rounded-lg p-2', result.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{result.message}</p>}
    </div>
  )
}
