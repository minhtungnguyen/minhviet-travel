'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { BedDouble, Copy, Map as MapIcon, RotateCcw, Sparkles, Upload } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { uploadSizeProblem } from '@/lib/ai-import/limits'
import { AI_JOB_STATUS_LABEL, type AiJobStatus } from '@/lib/ai-import/job-model'

type DuplicateHit = { jobId: string; status: string; createdAt: string; fileName: string }

const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

/**
 * One upload = one tour programme (1–5 files: e.g. the Word itinerary +
 * the price poster). Sent to /api/v1/ai-import/jobs; AI reads it in the background.
 * The same file already in an earlier job is refused (the server compares
 * sha256); only an approver may choose to have it read again.
 */
export function AiImportUploadForm({ canApprove = false, defaultType = 'group_tour' }: { canApprove?: boolean; defaultType?: 'group_tour' | 'hotel' }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [productType, setProductType] = useState<'group_tour' | 'hotel'>(defaultType)
  const [websiteUrl, setWebsiteUrl] = useState('')
  const isHotel = productType === 'hotel'
  const [files, setFiles] = useState<File[]>([])
  const [markupMode, setMarkupMode] = useState('none')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const [duplicates, setDuplicates] = useState<{ hits: DuplicateHit[]; canOverride: boolean } | null>(null)

  async function send(confirmDuplicate: boolean) {
    const form = formRef.current
    if (!form) return
    if (files.length === 0 && !(isHotel && websiteUrl.trim())) return setMessage({ ok: false, text: isHotel ? 'Chọn ít nhất một file hoặc dán link trang web chính thức.' : 'Chọn ít nhất một file.' })
    const tooBig = uploadSizeProblem(files)
    if (tooBig) return setMessage({ ok: false, text: tooBig })
    setPending(true)
    setMessage(null)
    setDuplicates(null)
    try {
      const data = new FormData(form)
      data.delete('files')
      for (const file of files) data.append('files', file)
      if (confirmDuplicate) data.set('confirmDuplicate', '1')
      data.set('productType', productType)
      const res = await fetch('/api/v1/ai-import/jobs', { method: 'POST', body: data })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        const hits = body?.error?.details?.duplicates as DuplicateHit[] | undefined
        if (res.status === 409 && Array.isArray(hits) && hits.length > 0) {
          setDuplicates({ hits, canOverride: Boolean(body?.error?.details?.canOverride) && canApprove })
        }
        throw new Error(body?.error?.message ?? (res.status === 413 ? 'File quá lớn.' : 'Không gửi được file.'))
      }
      setMessage({ ok: true, text: 'Đã gửi. AI đang đọc (thường 1–3 phút), danh sách bên dưới tự cập nhật.' })
      setFiles([])
      setWebsiteUrl('')
      form.reset()
      setMarkupMode('none')
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'Có lỗi xảy ra.' })
    } finally {
      setPending(false)
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send(false)
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-mv-journey-blue" />
          <h2 className="font-display text-lg font-bold text-foreground">{isHotel ? 'Tải tài liệu khách sạn mới' : 'Tải chương trình tour mới'}</h2>
        </div>
        <div className="inline-flex rounded-full border border-border bg-secondary/40 p-1 text-sm" role="radiogroup" aria-label="Loại sản phẩm">
          {(
            [
              ['group_tour', 'Tour ghép', MapIcon],
              ['hotel', 'Khách sạn & Resort', BedDouble],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={productType === value}
              onClick={() => setProductType(value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${productType === value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-secondary/30 px-4 py-6 text-center text-sm text-muted-foreground hover:border-primary">
        <Upload className="size-6" />
        <span>
          {isHotel ? (
            <>
              <b className="text-foreground">Chọn file</b> (tối đa 5 file của CÙNG một khách sạn, mỗi file ≤ 20MB): bảng giá TA, hợp đồng, fact sheet, brochure (.pdf, .docx, .xlsx, ảnh). AI chỉ lấy thông tin, <b>không lấy giá</b>.
            </>
          ) : (
            <>
              <b className="text-foreground">Chọn file</b> (tối đa 5 file của CÙNG một tour, mỗi file ≤ 20MB): .docx, .xlsx (Excel), .pdf, ảnh poster / bảng giá
            </>
          )}
        </span>
        <input
          type="file"
          name="files"
          multiple
          accept=".docx,.xlsx,.xlsm,.pdf,.txt,.csv,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5))}
        />
        {files.length > 0 && (
          <span className="mt-1 text-foreground">
            {files.map((f) => f.name).join(' · ')}
          </span>
        )}
      </label>
      {isHotel ? (
        <label className="block space-y-1 text-sm">
          <span className="font-semibold text-foreground">Link trang web chính thức của khách sạn (không bắt buộc)</span>
          <input name="websiteUrl" type="url" inputMode="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://www.ten-khach-san.com" className={FIELD} />
          <span className="block text-xs text-muted-foreground">Chỉ dán trang của chính khách sạn (không dán link đại lý, OTA). AI đọc thêm thương hiệu, số phòng, năm khai trương, tiện ích; số liệu vẫn được máy đối chiếu.</span>
        </label>
      ) : (
      <div className="grid gap-4 md:grid-cols-3">
        <label className="space-y-1 text-sm">
          <span className="font-semibold text-foreground">Loại tour</span>
          <select name="marketHint" className={FIELD} defaultValue="">
            <option value="">Để AI tự nhận</option>
            <option value="INTERNATIONAL">Tour ghép quốc tế</option>
            <option value="DOMESTIC">Tour ghép trong nước</option>
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-semibold text-foreground">Giá trong file</span>
          <select name="markupMode" className={FIELD} value={markupMode} onChange={(e) => setMarkupMode(e.target.value)}>
            <option value="none">Là giá bán cho khách (giữ nguyên)</option>
            <option value="fixed">Là giá đối tác: cộng thêm số tiền cố định</option>
            <option value="da_nang">Là giá đối tác Đà Nẵng: +150k (1 ngày) … +550k (5 ngày)</option>
          </select>
        </label>
        {markupMode === 'fixed' ? (
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-foreground">Cộng thêm mỗi giá (đ)</span>
            <input name="markupAmount" inputMode="numeric" placeholder="200000" className={FIELD} />
          </label>
        ) : (
          <div />
        )}
      </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-semibold text-foreground">Tên nhà cung cấp cần ẩn</span>
          <input name="hiddenNames" placeholder={isHotel ? 'Ví dụ: tên đại lý cấp 1 gửi file' : 'Ví dụ: ABC Travel, Danang Group Tour'} className={FIELD} />
          <span className="block text-xs text-muted-foreground">Cách nhau bằng dấu phẩy. Máy sẽ chặn nếu tên này lọt vào nội dung hiển thị.</span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-semibold text-foreground">Ghi chú cho AI (không bắt buộc)</span>
          <input name="staffNote" placeholder={isHotel ? 'Ví dụ: file 1 là hợp đồng TA 2027, file 2 là fact sheet' : 'Ví dụ: poster là giá, file Word là lịch trình'} className={FIELD} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <MVButton type="submit" loading={pending} disabled={pending || (files.length === 0 && !(isHotel && websiteUrl.trim()))}>
          <Sparkles /> Gửi cho AI đọc
        </MVButton>
        {message && !duplicates && <p className={message.ok ? 'text-sm text-emerald-700' : 'text-sm text-destructive'}>{message.text}</p>}
      </div>
      {duplicates && (
        <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          <p className="flex items-center gap-2 font-semibold">
            <Copy className="size-4" /> File này đã được tải lên trước đây
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {duplicates.hits.map((hit) => (
              <li key={`${hit.jobId}-${hit.fileName}`}>
                <b>{hit.fileName}</b>: lần nhập lúc{' '}
                {new Date(hit.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })} (
                {AI_JOB_STATUS_LABEL[hit.status as AiJobStatus] ?? hit.status}).{' '}
                <Link href={`/admin/nhap-ai/${hit.jobId}`} className="font-semibold text-mv-journey-blue underline">
                  Mở lần nhập đó
                </Link>
              </li>
            ))}
          </ul>
          <p>Tải lại sẽ tốn thêm chi phí AI và có thể tạo bản nháp trùng.</p>
          {duplicates.canOverride ? (
            <MVButton type="button" size="sm" variant="outline" loading={pending} onClick={() => void send(true)}>
              <RotateCcw /> Vẫn gửi cho AI đọc lại
            </MVButton>
          ) : (
            <p className="text-xs">Nếu thật sự cần đọc lại (ví dụ nhà cung cấp gửi bản sửa trùng tên), nhờ người duyệt làm.</p>
          )}
        </div>
      )}
    </form>
  )
}
