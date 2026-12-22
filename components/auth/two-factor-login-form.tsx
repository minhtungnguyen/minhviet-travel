'use client'

import { useState } from 'react'
import { MVButton } from '@/components/mv/mv-button'
import { CodeInput, FormError } from '@/components/auth/code-input'
import { LogoutButton } from '@/components/admin/logout-button'
import { submitRecoveryCodeAction, verifyLoginCodeAction } from '@/app/xac-thuc-2-lop/actions'

export function TwoFactorLoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<'code' | 'recovery'>('code')
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function switchMode(to: 'code' | 'recovery') {
    setMode(to)
    setValue('')
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const result = mode === 'code' ? await verifyLoginCodeAction(value, next) : await submitRecoveryCodeAction(value, next)
      if (!result.ok) {
        setError(result.message)
        setValue('')
        setLoading(false)
        return
      }
      // Full page load: the router may still hold "blocked" answers from
      // before the code was accepted.
      window.location.assign(result.redirectTo)
    } catch {
      setError('Có lỗi xảy ra. Vui lòng thử lại.')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {mode === 'code' ? (
        <CodeInput key="code" autoFocus label="Mã 6 số trong Google Authenticator" value={value} onChange={setValue} />
      ) : (
        <label className="block" key="recovery">
          <span className="text-xs font-semibold text-muted-foreground">Mã khôi phục (4 cụm, mỗi cụm 5 ký tự)</span>
          <input
            required
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mt-1.5 h-14 w-full rounded-lg border border-border bg-background px-3.5 text-center font-mono text-base uppercase tracking-wider outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary"
          />
          <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
            Mã này chỉ dùng một lần. Dùng xong, xác thực 2 lớp trên điện thoại cũ bị gỡ và bạn cần quét mã QR mới.
          </span>
        </label>
      )}

      <FormError message={error} />

      <MVButton type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
        {mode === 'code' ? 'Xác nhận' : 'Dùng mã khôi phục'}
      </MVButton>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <button type="button" className="font-medium text-mv-journey-blue hover:underline" onClick={() => switchMode(mode === 'code' ? 'recovery' : 'code')}>
          {mode === 'code' ? 'Mất điện thoại? Dùng mã khôi phục' : 'Quay lại nhập mã 6 số'}
        </button>
        <LogoutButton />
      </div>
    </form>
  )
}
