'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { PlugZap } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { checkConnectionAction, type AiImportActionResult } from '@/app/admin/nhap-ai/actions'
import { cn } from '@/lib/utils'

/** Free check of key + model + account; success re-opens uploads ("cầu dao"). Approvers only. */
export function ConnectionCheckButton() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<AiImportActionResult | null>(null)
  return (
    <div className="space-y-2">
      <MVButton
        size="sm"
        variant="outline"
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await checkConnectionAction()
            setResult(res)
            if (res.ok) router.refresh()
          })
        }
      >
        <PlugZap /> Kiểm tra kết nối
      </MVButton>
      {result && <p className={cn('rounded-lg p-2 text-xs', result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>{result.message}</p>}
      <p className="text-xs opacity-70">Không tốn phí: chỉ hỏi Claude xem khóa và tên mô hình có dùng được không.</p>
    </div>
  )
}
