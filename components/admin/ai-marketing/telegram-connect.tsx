'use client'

import { useState, useTransition } from 'react'
import { Send } from 'lucide-react'
import { connectTelegramAction, disconnectTelegramAction, type TelegramConnectResult } from '@/app/admin/ai-hub/truyen-thong/telegram-actions'
import { cn } from '@/lib/utils'

/** "Duyệt bài qua Telegram": link or unlink the signed-in person's own Telegram account. */
export function TelegramConnect({ linked }: { linked: boolean }) {
  const [result, setResult] = useState<TelegramConnectResult | null>(null)
  const [pending, start] = useTransition()
  return (
    <section className="max-w-5xl rounded-xl border border-border bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Send className="size-4 text-mv-journey-blue" aria-hidden /> Duyệt bài qua Telegram
      </p>
      <p className={cn('mt-1 text-sm', linked ? 'text-emerald-700' : 'text-muted-foreground')}>
        {linked ? 'Đã kết nối: bài nháp AI soạn xong được gửi vào chat riêng của anh/chị với bot, kèm nút Đăng ngay, Hẹn 08:00, Cần sửa, Bỏ.' : 'Chưa kết nối. Kết nối một lần để nhận bài nháp và duyệt ngay trên điện thoại.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => start(async () => setResult(await connectTelegramAction()))} className="rounded-lg bg-mv-journey-blue px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
          {linked ? 'Kết nối lại' : 'Kết nối Telegram của tôi'}
        </button>
        {linked && (
          <button type="button" disabled={pending} onClick={() => start(async () => setResult(await disconnectTelegramAction()))} className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary disabled:opacity-50">
            Ngắt kết nối
          </button>
        )}
      </div>
      {result && <p className={cn('mt-2 text-sm', result.ok ? 'text-foreground' : 'text-red-700')}>{result.message}</p>}
      {result?.ok && result.url && (
        <a href={result.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-mv-journey-blue hover:underline">
          Mở bot trong Telegram →
        </a>
      )}
    </section>
  )
}
