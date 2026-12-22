'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Copy, KeyRound, Printer, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { CodeInput, FormError } from '@/components/auth/code-input'
import { confirmSetupAction, newRecoveryCodeAction, startSetupAction, turnOffAction } from '@/app/xac-thuc-2-lop/actions'

type Step =
  | { name: 'home' }
  | { name: 'scan'; factorId: string; qr: string; secret: string }
  | { name: 'recovery'; code: string | null }
  | { name: 'ask'; purpose: 'turn-off' | 'new-code' }

function when(value: string | null) {
  if (!value) return null
  return new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
}

export function TwoFactorPanel({
  enabled,
  recoveryCreatedAt,
  hasRecoveryCode,
  doneHref,
}: {
  enabled: boolean
  recoveryCreatedAt: string | null
  hasRecoveryCode: boolean
  /** Where "Xong" leads after setting up; omitted = stay on this page. */
  doneHref?: string
}) {
  const router = useRouter()
  const [step, setStep] = useState<Step>({ name: 'home' })
  const [code, setCode] = useState('')
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function go(next: Step) {
    setStep(next)
    setCode('')
    setError(null)
    setSaved(false)
    setCopied(false)
  }

  async function run(work: () => Promise<void>) {
    setLoading(true)
    setError(null)
    setNotice(null)
    try {
      await work()
    } catch {
      setError('Có lỗi xảy ra. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  const start = () =>
    run(async () => {
      const result = await startSetupAction()
      if (!result.ok) setError(result.message)
      else go({ name: 'scan', factorId: result.factorId, qr: result.qr, secret: result.secret })
    })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    void run(async () => {
      if (step.name === 'scan') {
        const result = await confirmSetupAction(step.factorId, code)
        if (!result.ok) return setError(result.message)
        return go({ name: 'recovery', code: result.recoveryCode })
      }
      if (step.name !== 'ask') return
      if (step.purpose === 'new-code') {
        const result = await newRecoveryCodeAction(code)
        if (!result.ok) return setError(result.message)
        return go({ name: 'recovery', code: result.recoveryCode })
      }
      const result = await turnOffAction(code)
      if (!result.ok) return setError(result.message)
      go({ name: 'home' })
      setNotice('Đã tắt xác thực 2 lớp. Từ giờ chỉ cần mật khẩu là vào được.')
      router.refresh()
    })
  }

  const finish = () => {
    if (doneHref) router.push(doneHref)
    else {
      go({ name: 'home' })
      setNotice('Xác thực 2 lớp đang bật. Lần đăng nhập sau, web sẽ hỏi mã 6 số.')
    }
    router.refresh()
  }

  if (step.name === 'scan') {
    return (
      <form onSubmit={submit} className="space-y-6">
        <ol className="space-y-6">
          <li className="space-y-3">
            <p className="font-semibold text-foreground">1. Mở Google Authenticator, bấm dấu + rồi chọn &quot;Quét mã QR&quot;</p>
            <div className="flex flex-col items-start gap-5 sm:flex-row">
              {/* eslint-disable-next-line @next/next/no-img-element -- one-time data: URL, must not go through the image optimizer */}
              <img src={step.qr} alt="Mã QR để thêm Minh Việt Travel vào Google Authenticator" width={208} height={208} className="rounded-xl border border-border bg-white p-1" />
              <div className="min-w-0 text-sm text-muted-foreground">
                <p>Không quét được? Chọn &quot;Nhập khóa thiết lập&quot; và gõ dãy này:</p>
                <code className="mt-2 block break-all rounded-lg bg-secondary px-3 py-2 font-mono text-sm text-foreground">
                  {step.secret.match(/.{1,4}/g)?.join(' ')}
                </code>
                <p className="mt-3">Mã QR có hạn 5 phút. Không chụp, không gửi mã này cho ai.</p>
                <button type="button" onClick={start} disabled={loading} className="mt-2 font-semibold text-primary hover:underline disabled:opacity-50">
                  Tạo mã QR khác
                </button>
              </div>
            </div>
          </li>
          <li className="max-w-sm space-y-3">
            <p className="font-semibold text-foreground">2. Nhập mã 6 số đang hiện trong ứng dụng</p>
            <CodeInput label="Mã 6 số" value={code} onChange={setCode} />
          </li>
        </ol>
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <MVButton type="submit" variant="primary" loading={loading}>
            Xác nhận
          </MVButton>
          <MVButton type="button" variant="outline" onClick={() => go({ name: 'home' })}>
            Để sau
          </MVButton>
        </div>
      </form>
    )
  }

  if (step.name === 'recovery') {
    return (
      <div className="space-y-5">
        <p className="flex items-start gap-2 text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Xác thực 2 lớp đang bật.
        </p>
        {step.code ? (
          <>
            <div className="rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-5">
              <p className="font-semibold text-amber-900">Mã khôi phục của bạn (chỉ hiện một lần này)</p>
              <p data-testid="recovery-code" className="mt-3 break-all font-mono text-lg font-bold tracking-wider text-foreground sm:text-xl">
                {step.code}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-amber-900">
                Giống chìa khóa dự phòng của két sắt: mất điện thoại thì dùng mã này để vào lại. Hãy chép ra giấy, cất nơi khóa được. Không lưu cùng mật khẩu, không gửi qua Zalo.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                <MVButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => navigator.clipboard.writeText(step.code ?? '').then(() => setCopied(true), () => setCopied(false))}
                >
                  <Copy /> {copied ? 'Đã chép' : 'Chép mã'}
                </MVButton>
                <MVButton type="button" size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer /> In ra giấy
                </MVButton>
              </div>
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
              Tôi đã cất mã khôi phục ở nơi an toàn.
            </label>
          </>
        ) : (
          <FormError message='Chưa tạo được mã khôi phục. Bấm "Xong" rồi chọn "Tạo mã khôi phục mới".' />
        )}
        <MVButton type="button" variant="primary" disabled={Boolean(step.code) && !saved} onClick={finish}>
          Xong
        </MVButton>
      </div>
    )
  }

  if (step.name === 'ask') {
    const off = step.purpose === 'turn-off'
    return (
      <form onSubmit={submit} className="max-w-sm space-y-5">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {off
            ? 'Tắt xong, ai biết mật khẩu của bạn là vào được Admin. Nhập mã 6 số để xác nhận tắt.'
            : 'Mã khôi phục cũ sẽ hết tác dụng. Nhập mã 6 số để tạo mã mới.'}
        </p>
        <CodeInput autoFocus label="Mã 6 số trong Google Authenticator" value={code} onChange={setCode} />
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <MVButton type="submit" variant={off ? 'danger' : 'primary'} loading={loading}>
            {off ? 'Tắt xác thực 2 lớp' : 'Tạo mã mới'}
          </MVButton>
          <MVButton type="button" variant="outline" onClick={() => go({ name: 'home' })}>
            Hủy
          </MVButton>
        </div>
      </form>
    )
  }

  return (
    <div className="space-y-5">
      {notice && <p className="rounded-lg bg-secondary px-3.5 py-3 text-sm text-secondary-foreground">{notice}</p>}
      {enabled ? (
        <>
          <p className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-6 shrink-0 text-emerald-600" />
            <span>
              <span className="block font-semibold text-foreground">Đang bật</span>
              <span className="mt-1 block text-sm text-muted-foreground">Mỗi lần đăng nhập, web hỏi thêm mã 6 số trên điện thoại của bạn.</span>
            </span>
          </p>
          <p className="flex items-start gap-3">
            <KeyRound className={`mt-0.5 size-6 shrink-0 ${hasRecoveryCode ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span className="text-sm text-muted-foreground">
              {hasRecoveryCode
                ? `Có mã khôi phục${recoveryCreatedAt ? `, tạo ngày ${when(recoveryCreatedAt)}` : ''}. Không còn giữ tờ giấy ghi mã? Tạo mã mới.`
                : 'Chưa có mã khôi phục. Hãy tạo ngay để không bị khóa ngoài khi mất điện thoại.'}
            </span>
          </p>
          <FormError message={error} />
          <div className="flex flex-wrap gap-3">
            <MVButton size="sm" variant={hasRecoveryCode ? 'outline' : 'primary'} onClick={() => { setNotice(null); go({ name: 'ask', purpose: 'new-code' }) }}>
              <KeyRound /> Tạo mã khôi phục mới
            </MVButton>
            <MVButton size="sm" variant="outline" loading={loading} onClick={start}>
              <Smartphone /> Đổi sang điện thoại khác
            </MVButton>
            <MVButton size="sm" variant="outline" onClick={() => { setNotice(null); go({ name: 'ask', purpose: 'turn-off' }) }}>
              Tắt
            </MVButton>
          </div>
          {doneHref && (
            <MVButton variant="primary" onClick={finish}>
              Vào trang Admin
            </MVButton>
          )}
        </>
      ) : (
        <>
          <p className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-6 shrink-0 text-amber-600" />
            <span>
              <span className="block font-semibold text-foreground">Chưa bật</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                Hiện chỉ cần mật khẩu là vào được Admin. Bật lên thì cần thêm mã 6 số trên điện thoại, giống rút tiền ATM: phải có cả thẻ lẫn mã PIN.
              </span>
            </span>
          </p>
          <FormError message={error} />
          <MVButton variant="primary" loading={loading} onClick={start}>
            <ShieldCheck /> Bật xác thực 2 lớp
          </MVButton>
        </>
      )}
    </div>
  )
}
