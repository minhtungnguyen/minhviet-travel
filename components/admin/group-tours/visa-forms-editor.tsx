'use client'

export { toVisaFormsValue, visaFormsPayload, type VisaFormsValue } from '@/lib/group-tours/visa-forms'

import { useRef, useState, useTransition } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { FileText, ImageIcon, Loader2, Trash2, Upload, Wand2, X } from 'lucide-react'
import { LibraryDialog } from '@/components/admin/content-editor/media-picker'
import { uploadFileToLibrary } from '@/components/admin/content-editor/media-upload'
import { listMediaDocumentsAction, type MediaDocumentOption } from '@/app/admin/noi-dung/media-actions'
import { splitVisaNotes, type VisaFormsValue } from '@/lib/group-tours/visa-forms'
import { DOWNLOAD_FORM_MAX_BYTES, DOWNLOAD_FORM_MIME, WORD_MIME, type DownloadForm } from '@/modules/group-tours/schemas/group-tour.schema'

const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:opacity-70'
const INPUT = 'h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-70'

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)
const isDoc = (mime: string): mime is DownloadForm['mime'] => (DOWNLOAD_FORM_MIME as readonly string[]).includes(mime)
/** Word → tờ khai khách điền; PDF → tài liệu đọc (tờ khai bắt buộc Word, owner 14/12/2026). */
const kindFor = (mime: DownloadForm['mime']): DownloadForm['kind'] => ((WORD_MIME as readonly string[]).includes(mime) ? 'FORM' : 'GUIDE')
const labelOf = (name: string) => name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim() || 'Tài liệu'

/**
 * Admin block "Visa, hộ chiếu và form tải về" (migration 0053): thủ tục dạng
 * chữ, ảnh mẫu hộ chiếu, PDF / Word ≤ 10 MB khách tải về. Everything here is public.
 */
export function VisaFormsEditor({
  value,
  onChange,
  readOnly,
  notes,
  onNotesChange,
}: {
  value: VisaFormsValue
  onChange: (next: VisaFormsValue) => void
  readOnly: boolean
  notes: string
  onNotesChange: (next: string) => void
}) {
  const [pickPhoto, setPickPhoto] = useState(false)
  const [docs, setDocs] = useState<MediaDocumentOption[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [pending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<VisaFormsValue>) => onChange({ ...value, ...patch })
  const visaNotes = splitVisaNotes(notes)

  function addForm(form: DownloadForm) {
    setError(null)
    if (value.downloadForms.length >= 10) return setError('Tối đa 10 file mỗi tour.')
    if (value.downloadForms.some((f) => f.url === form.url)) return
    set({ downloadForms: [...value.downloadForms, form] })
  }

  async function upload(list: FileList | null) {
    const file = list?.[0]
    if (!file) return
    setError(null)
    if (!isDoc(file.type)) return setError('Chỉ nhận file PDF hoặc Word (.pdf, .doc, .docx).')
    if (file.size > DOWNLOAD_FORM_MAX_BYTES) return setError('File tối đa 10 MB.')
    setUploading(true)
    try {
      const up = await uploadFileToLibrary(file, { imagesOnly: false, maxMb: 10 })
      addForm({ kind: kindFor(file.type), label: labelOf(file.name), url: up.url, fileName: file.name, mime: file.type, sizeBytes: file.size })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tải lên thất bại.')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">Thủ tục visa / giấy thông hành</span>
          {!readOnly && visaNotes.visa.length > 0 && (
            <button
              type="button"
              onClick={() => {
                set({ visaInfo: [value.visaInfo.trim(), ...visaNotes.visa].filter(Boolean).join('\n') })
                onNotesChange(visaNotes.rest)
              }}
              className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium"
            >
              <Wand2 className="h-3.5 w-3.5" /> {`Chuyển ${visaNotes.visa.length} dòng "Visa:" từ mục Lưu ý sang đây`}
            </button>
          )}
        </div>
        <textarea
          className={AREA}
          rows={5}
          placeholder={'Mỗi ý một dòng, vd:\nHộ chiếu còn hạn trên 6 tháng tính đến ngày về.\nĐi bằng giấy thông hành: nộp 2 ảnh 4x6 nền trắng và CCCD trước 10 ngày.'}
          value={value.visaInfo}
          disabled={readOnly}
          onChange={(e) => set({ visaInfo: e.target.value })}
        />
      </div>

      <div className="grid gap-5 md:grid-cols-[220px_1fr]">
        <div className="space-y-2">
          <div className="text-sm font-medium">Ảnh mẫu chụp hộ chiếu</div>
          {value.passportSample ? (
            <div className="relative overflow-hidden rounded-xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={optimizedSrc(value.passportSample.src, 640)} alt={value.passportSample.alt} className="aspect-[4/3] w-full object-contain bg-muted" />
              {!readOnly && (
                <button type="button" aria-label="Bỏ ảnh" onClick={() => set({ passportSample: null })} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-700">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={readOnly}
              onClick={() => setPickPhoto(true)}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border text-xs text-muted-foreground disabled:opacity-60"
            >
              <ImageIcon className="h-6 w-6" /> Chọn ảnh từ Thư viện
            </button>
          )}
          <p className="text-xs text-muted-foreground">Ảnh minh họa trang hộ chiếu chụp đúng cách. Không dùng hộ chiếu thật của khách.</p>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-medium">File khách tải về (tối đa 10 MB, tối đa 10 file)</div>
          <p className="text-xs text-muted-foreground">Tờ khai cho khách điền (vd tờ khai thông tin visa đoàn) bắt buộc là file Word để khách gõ trực tiếp. File PDF chỉ dùng cho tài liệu hướng dẫn để đọc.</p>
          {value.downloadForms.map((f, i) => (
            <div key={f.url} className="grid items-center gap-2 sm:grid-cols-[auto_240px_1fr_auto_auto]">
              <FileText className="h-5 w-5 text-primary" />
              <select
                className={INPUT}
                value={f.kind}
                disabled={readOnly}
                onChange={(e) => set({ downloadForms: value.downloadForms.map((x, j) => (j === i ? { ...x, kind: e.target.value as DownloadForm['kind'] } : x)) })}
              >
                <option value="FORM" disabled={f.mime === 'application/pdf'}>
                  Tờ khai khách điền (Word)
                </option>
                <option value="GUIDE">Tài liệu để đọc</option>
              </select>
              <input
                className={INPUT}
                value={f.label}
                disabled={readOnly}
                onChange={(e) => set({ downloadForms: value.downloadForms.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })}
              />
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                {f.fileName} · {sizeLabel(f.sizeBytes)}
              </span>
              {!readOnly && (
                <button type="button" aria-label="Bỏ file" onClick={() => set({ downloadForms: value.downloadForms.filter((_, j) => j !== i) })} className="rounded-md p-1.5 text-red-700 hover:bg-red-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => void upload(e.target.files)} />
              <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-50">
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Tải file lên
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(async () => setDocs(await listMediaDocumentsAction()))}
                className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" /> {pending ? 'Đang tải...' : 'Chọn file đã có trong Thư viện'}
              </button>
            </div>
          )}
          {docs && (
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {docs.length === 0 && <p className="text-xs text-muted-foreground">Thư viện chưa có file PDF / Word nào dưới 10 MB.</p>}
              {docs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => isDoc(d.mime) && addForm({ kind: kindFor(d.mime), label: labelOf(d.name), url: d.url, fileName: d.name, mime: d.mime, sizeBytes: d.sizeBytes })}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                >
                  <span className="truncate">{d.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{sizeLabel(d.sizeBytes)}</span>
                </button>
              ))}
            </div>
          )}
          {error && <p className="text-xs text-red-700">{error}</p>}
        </div>
      </div>

      {pickPhoto && (
        <LibraryDialog
          onPick={(img) => {
            set({ passportSample: { src: img.url, alt: img.alt || 'Ảnh mẫu chụp hộ chiếu' } })
            setPickPhoto(false)
          }}
          onClose={() => setPickPhoto(false)}
        />
      )}
    </div>
  )
}
