'use client'

import { useState } from 'react'
import { Check, Copy, KeyRound } from 'lucide-react'

/**
 * Shows a freshly created one-time link exactly once. It is not stored
 * anywhere: closing or reloading the page loses it (create a new one).
 */
export function OneTimeLinkCard({ link, title, personName }: { link: string; title: string; personName: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5">
      <div className="flex items-start gap-3">
        <KeyRound className="mt-0.5 size-5 shrink-0 text-emerald-700" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h3 className="font-semibold text-emerald-900">{title}</h3>
            <p className="mt-1 text-sm text-emerald-900/80">
              Gửi riêng link này cho <strong>{personName}</strong> (Zalo hoặc trực tiếp). Người nhận mở link, tự đặt mật khẩu rồi
              đăng nhập. Link chỉ dùng được <strong>một lần</strong> và hết hạn sau thời gian ngắn; hết hạn thì bấm tạo link mới.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
              className="h-11 min-w-0 flex-1 rounded-lg border border-emerald-300 bg-white px-3 font-mono text-xs text-foreground"
              aria-label="Link dùng một lần"
            />
            <button
              type="button"
              onClick={copy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? 'Đã chép' : 'Chép link'}
            </button>
          </div>
          <p className="text-xs text-emerald-900/70">
            Link không được lưu lại ở đâu. Đóng trang này là mất; cần thì tạo link mới (link cũ chưa dùng vẫn còn hạn đến khi hết giờ).
          </p>
        </div>
      </div>
    </div>
  )
}
