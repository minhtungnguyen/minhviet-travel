'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { BedDouble, Copy, GraduationCap, Map as MapIcon, RotateCcw, Sparkles, Upload, UsersRound } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { AI_IMPORT_MAX_BATCH, AI_IMPORT_MAX_FILES, uploadSizeProblem } from '@/lib/ai-import/limits'
import { AI_JOB_STATUS_LABEL, AI_PRODUCT_LABEL, AI_PRODUCT_TYPES, type AiJobStatus, type AiProductType } from '@/lib/ai-import/job-model'

type DuplicateHit = { jobId: string; status: string; createdAt: string; fileName: string }

type Sent = { name: string; ok: boolean; text: string }

const ICON: Record<AiProductType, typeof MapIcon> = { group_tour: MapIcon, custom_tour: UsersRound, student_tour: GraduationCap, hotel: BedDouble }
const HEADING: Record<AiProductType, string> = { group_tour: 'Tải chương trình tour mới', custom_tour: 'Tải chương trình đã thiết kế riêng', student_tour: 'Tải chương trình đã làm cho trường', hotel: 'Tải tài liệu khách sạn mới' }
const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

/**
 * One upload = one product (1–5 files: e.g. the Word itinerary + the price
 * poster). Tour thiết kế riêng and Tour học sinh: each file is a programme of its own (owner
 * 29/12/2026), so up to 10 files go out one after another. Sent to /api/v1/ai-import/jobs; AI reads it in the background.
 * The same file already in an earlier job is refused (the server compares
 * sha256); only an approver may choose to have it read again.
 */
export function AiImportUploadForm({ canApprove = false, defaultType = 'group_tour' }: { canApprove?: boolean; defaultType?: AiProductType }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [productType, setProductType] = useState<AiProductType>(defaultType)
  const [websiteUrl, setWebsiteUrl] = useState('')
  const isHotel = productType === 'hotel'
  const isStudent = productType === 'student_tour'
  const isProgram = productType === 'custom_tour' || isStudent
  const [together, setTogether] = useState(false)
  const separate = isProgram && !together
  const maxFiles = separate ? AI_IMPORT_MAX_BATCH : AI_IMPORT_MAX_FILES
  const [files, setFiles] = useState<File[]>([])
  const [markupMode, setMarkupMode] = useState('none')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  /** Several files, one programme each: what happened to every file. */
  const [sent, setSent] = useState<Sent[]>([])
  const [duplicates, setDuplicates] = useState<{ hits: DuplicateHit[]; canOverride: boolean } | null>(null)

  async function sendOne(form: HTMLFormElement, group: File[], confirmDuplicate: boolean) {
    const tooBig = uploadSizeProblem(group)
    if (tooBig) throw new Error(tooBig)
    const data = new FormData(form)
    data.delete('files')
    for (const file of group) data.append('files', file)
    if (confirmDuplicate) data.set('confirmDuplicate', '1')
    data.set('productType', productType)
    const res = await fetch('/api/v1/ai-import/jobs', { method: 'POST', body: data })
    const body = await res.json().catch(() => null)
    if (res.ok) return
    const hits = body?.error?.details?.duplicates as DuplicateHit[] | undefined
    if (res.status === 409 && Array.isArray(hits) && hits.length > 0) setDuplicates({ hits, canOverride: Boolean(body?.error?.details?.canOverride) && canApprove })
    throw new Error(body?.error?.message ?? (res.status === 413 ? 'File quá lớn.' : 'Không gửi được file.'))
  }

  async function send(confirmDuplicate: boolean) {
    const form = formRef.current
    if (!form) return
    if (files.length === 0 && !(isHotel && websiteUrl.trim())) return setMessage({ ok: false, text: isHotel ? 'Chọn ít nhất một file hoặc dán link trang web chính thức.' : 'Chọn ít nhất một file.' })
    if (files.length > maxFiles) return setMessage({ ok: false, text: `Đang chọn ${files.length} file, mỗi lần tối đa ${maxFiles}.` })
    setPending(true)
    setMessage(null)
    setDuplicates(null)
    setSent([])
    try {
      // Heavy Word / PowerPoint files lose their photos here: the reader takes only the text.
      const light: File[] = []
      for (const file of files) light.push((await import('@/lib/ai-import/strip-media').then((m) => m.lightenOfficeFile(file)).catch(() => ({ file }))).file)
      if (separate && files.length > 1) {
        const results: Sent[] = []
        for (const [i, file] of light.entries()) {
          setMessage({ ok: true, text: `Đang gửi file ${i + 1}/${light.length}…` })
          const result = await sendOne(form, [file], false).then(
            () => ({ name: file.name, ok: true, text: 'đã gửi, AI đang đọc' }),
            (error: unknown) => ({ name: file.name, ok: false, text: error instanceof Error ? error.message : 'Không gửi được.' }),
          )
          results.push(result)
          setSent([...results])
        }
        const failed = files.filter((_, i) => !results[i].ok)
        setDuplicates(null)
        // What did not go through stays chosen, so it can be sent again.
        setFiles(failed)
        setMessage({ ok: failed.length === 0, text: failed.length ? `Đã gửi ${files.length - failed.length}/${files.length} file. File còn lại vẫn đang được chọn.` : `Đã gửi ${files.length} file. AI đọc lần lượt, danh sách bên dưới tự cập nhật.` })
        if (failed.length === 0) form.reset()
      } else {
        await sendOne(form, light, confirmDuplicate)
        setMessage({ ok: true, text: 'Đã gửi. AI đang đọc (thường 1–3 phút), danh sách bên dưới tự cập nhật.' })
        setFiles([])
        setWebsiteUrl('')
        form.reset()
        setMarkupMode('none')
      }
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
          <h2 className="font-display text-lg font-bold text-foreground">{HEADING[productType]}</h2>
        </div>
        <div className="flex flex-wrap rounded-2xl border border-border bg-secondary/40 p-1 text-sm sm:rounded-full" role="radiogroup" aria-label="Loại sản phẩm">
          {AI_PRODUCT_TYPES.map((value) => {
            const Icon = ICON[value]
            return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={productType === value}
              onClick={() => setProductType(value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${productType === value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <Icon className="size-4" /> {AI_PRODUCT_LABEL[value]}
            </button>
            )
          })}
        </div>
      </div>
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-secondary/30 px-4 py-6 text-center text-sm text-muted-foreground hover:border-primary">
        <Upload className="size-6" />
        <span>
          {isProgram ? (
            <>
              <b className="text-foreground">Chọn file</b>, {separate ? `tối đa ${AI_IMPORT_MAX_BATCH} file, mỗi file là một chương trình` : `tối đa ${AI_IMPORT_MAX_FILES} file của cùng một chương trình`}. Nhận Word, Excel, PowerPoint, PDF, ảnh. AI <b>không lấy giá</b> và ẩn {isStudent ? 'tên trường, tên lớp, tên giáo viên' : 'tên khách'}, tên đối tác.
            </>
          ) : isHotel ? (
            <>
              <b className="text-foreground">Chọn file</b> (tối đa {AI_IMPORT_MAX_FILES} file của CÙNG một khách sạn): bảng giá TA, hợp đồng, fact sheet, brochure. Nhận Word, Excel, PowerPoint, PDF, ảnh. AI chỉ lấy thông tin, <b>không lấy giá</b>.
            </>
          ) : (
            <>
              <b className="text-foreground">Chọn file</b> (tối đa {AI_IMPORT_MAX_FILES} file của CÙNG một tour): Word, Excel, PowerPoint, PDF, ảnh poster hoặc bảng giá
            </>
          )}
        </span>
        <input
          type="file"
          name="files"
          multiple
          className="sr-only"
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
        {files.length > 0 && (
          <span className="mt-1 text-foreground">
            {files.map((f) => f.name).join(' · ')}
          </span>
        )}
      </label>
      {isProgram ? (
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 size-4" checked={together} onChange={(e) => setTogether(e.target.checked)} />
          <span>Các file này là của <b>cùng một</b> chương trình (ví dụ lịch trình một file, danh sách dịch vụ một file)</span>
        </label>
      ) : isHotel ? (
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
          <span className="font-semibold text-foreground">{isStudent ? 'Tên trường, giáo viên, đối tác cần ẩn (không bắt buộc)' : isProgram ? 'Tên khách, đối tác cần ẩn (không bắt buộc)' : 'Tên nhà cung cấp cần ẩn'}</span>
          <input name="hiddenNames" placeholder={isStudent ? 'Ví dụ: tên trường, tên viết tắt' : isProgram ? 'Ví dụ: tên công ty khách, tên viết tắt' : isHotel ? 'Ví dụ: tên đại lý cấp 1 gửi file' : 'Ví dụ: ABC Travel, Danang Group Tour'} className={FIELD} />
          <span className="block text-xs text-muted-foreground">Cách nhau bằng dấu phẩy. Máy sẽ chặn nếu tên này lọt vào nội dung hiển thị.</span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-semibold text-foreground">Ghi chú cho AI (không bắt buộc)</span>
          <input name="staffNote" placeholder={isStudent ? 'Ví dụ: đoàn khối 8, file có kèm tờ trình' : isProgram ? 'Ví dụ: đoàn này là 3 gia đình bạn học cũ' : isHotel ? 'Ví dụ: file 1 là hợp đồng TA 2027, file 2 là fact sheet' : 'Ví dụ: poster là giá, file Word là lịch trình'} className={FIELD} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <MVButton type="submit" loading={pending} disabled={pending || (files.length === 0 && !(isHotel && websiteUrl.trim()))}>
          <Sparkles /> Gửi cho AI đọc
        </MVButton>
        {message && !duplicates && <p className={message.ok ? 'text-sm text-emerald-700' : 'text-sm text-destructive'}>{message.text}</p>}
      </div>
      {sent.length > 0 && (
        <ul className="space-y-1 text-sm" aria-label="Kết quả gửi từng file">
          {sent.map((row, i) => (
            <li key={i} className={row.ok ? 'text-emerald-700' : 'text-destructive'}>
              {row.ok ? '✓' : '✗'} <b>{row.name}</b>: {row.text}
            </li>
          ))}
        </ul>
      )}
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
