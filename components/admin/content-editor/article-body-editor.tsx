'use client'

import { useRef, useState } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { AlertCircle, Heading2, Heading3, ImagePlus, Lightbulb, List, ListOrdered, Radio } from 'lucide-react'
import { LibraryDialog } from '@/components/admin/content-editor/media-picker'
import { BodyImagesPanel, LayoutPicker, type BodyMediaInfo } from '@/components/admin/news/body-images-panel'
import { LinkBlockDialog, LinkBlocksPanel } from '@/components/admin/content-editor/link-blocks'
import { markerFor, type BodyEdit } from '@/lib/content/article-form-codec'
import { ARTICLE_GALLERY_MAX_IMAGES, ARTICLE_TEXT_LIMITS, type ArticleBlock, type ArticleImageLayout } from '@/modules/content/schemas/content.schema'
import type { MediaImageOption } from '@/app/admin/noi-dung/media-actions'
import { cn } from '@/lib/utils'

const AREA = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-primary disabled:opacity-60'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** False when a file was stored but its Media Library row could not be read back. */
export const isLibraryId = (id: string) => UUID.test(id)

/**
 * The body field shared by Admin → Tin tức and Admin → Ưu đãi: plain text
 * with a small toolbar (lib/content/article-form-codec.ts), photos uploaded
 * or picked from the Media Library and placed at the cursor, a layout for
 * each photo group, and the "Ảnh trong bài" preview.
 */
export function ArticleBodyEditor({
  value,
  onChange,
  initialMedia,
  issues = [],
  readOnly,
  onError,
  rows = 18,
}: {
  value: BodyEdit
  onChange: (edit: BodyEdit) => void
  /** URL and pixel size of the photos already in the body. */
  initialMedia?: BodyMediaInfo
  /** Length problems of the current body (lib/content/article-body-issues.ts). */
  issues?: string[]
  readOnly: boolean
  onError: (message: string) => void
  rows?: number
}) {
  const [picking, setPicking] = useState(false)
  const [formatNotice, setFormatNotice] = useState<string | null>(null)
  const [media, setMedia] = useState<BodyMediaInfo>(initialMedia ?? {})
  /** Photos just picked (2 or more), waiting for the editor to choose how they are laid out. */
  const [pendingGroup, setPendingGroup] = useState<MediaImageOption[] | null>(null)
  const [addingLink, setAddingLink] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  /** Until someone clicks in the text there is no cursor: photos then go to the end. */
  const hasCursor = useRef(false)

  const altFrom = (option: MediaImageOption) => option.alt || option.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim() || 'Ảnh minh hoạ'

  /** Picked photos: one goes in as a single photo; several first ask for a layout (see chooseLayout). */
  function insertImages(options: MediaImageOption[]) {
    const valid = options.filter((o) => isLibraryId(o.id))
    if (valid.length < options.length) onError('Một số ảnh chưa vào được thư viện Media nên không chèn được. Hãy tải lại các ảnh đó.')
    setMedia((prev) => ({ ...prev, ...Object.fromEntries(valid.map((o) => [o.id, { url: o.url, width: o.width, height: o.height }])) }))
    setPicking(false)
    if (valid.length >= 2) setPendingGroup(valid)
    else if (valid.length === 1) insertBlocks([{ type: 'image', ...imageRef(valid[0]) }])
  }

  function imageRef(o: MediaImageOption) {
    return { mediaId: o.id, alt: altFrom(o), ...(o.width && o.height ? { width: o.width, height: o.height } : {}) }
  }

  /** The photos picked together become one group (24 photos at most per group) with the chosen layout. */
  function chooseLayout(layout: ArticleImageLayout) {
    const options = pendingGroup ?? []
    setPendingGroup(null)
    const groups: ArticleBlock[] = []
    for (let i = 0; i < options.length; i += ARTICLE_GALLERY_MAX_IMAGES) {
      const part = options.slice(i, i + ARTICLE_GALLERY_MAX_IMAGES)
      groups.push(part.length >= 2 ? { type: 'gallery', layout, images: part.map(imageRef) } : { type: 'image', ...imageRef(part[0]) })
    }
    insertBlocks(groups)
  }

  /** Puts the blocks at the cursor as marker lines. */
  function insertBlocks(blocks: ArticleBlock[]) {
    const markers = blocks.map((block, i) => markerFor(value.kept.length + i, block))
    const el = bodyRef.current
    const at = (hasCursor.current ? el?.selectionStart : undefined) ?? value.text.length
    const before = value.text.slice(0, at).replace(/\s*$/, '')
    const after = value.text.slice(at).replace(/^\s*/, '')
    onChange({ text: [before, ...markers, after].filter(Boolean).join('\n\n'), kept: [...value.kept, ...blocks] })
  }

  /** Toolbar: put a marker (## , ### , - …) at the start of the lines the cursor or selection is on. */
  function formatLines(prefix: string) {
    const el = bodyRef.current
    const body = value.text
    const start = el?.selectionStart ?? body.length
    const end = el?.selectionEnd ?? start
    const lineStart = body.lastIndexOf('\n', start - 1) + 1
    const nextBreak = body.indexOf('\n', Math.max(end, start))
    const lineEnd = nextBreak === -1 ? body.length : nextBreak
    const strip = (line: string) => line.replace(/^(#{1,3}\s+|[-•*]\s+|\d+[.)]\s+|!\s+|>\s+)/, '')
    const lines = body.slice(lineStart, lineEnd).split('\n')
    setFormatNotice(null)
    // A long line is a paragraph (the textarea only wraps it on screen): it cannot be a heading.
    if ((prefix === '## ' || prefix === '### ') && lines.some((line) => !/^#{1,3}\s+/.test(line) && strip(line).trim().length > ARTICLE_TEXT_LIMITS.heading)) {
      setFormatNotice(
        `Dòng đang chọn dài hơn ${ARTICLE_TEXT_LIMITS.heading} ký tự nên là một đoạn văn, không làm tiêu đề mục được. Hãy gõ một tiêu đề ngắn trên một dòng riêng rồi bấm lại.`,
      )
      return
    }
    const MATCH: Record<string, RegExp> = { '## ': /^##\s+/, '### ': /^###\s+/, '- ': /^[-•*]\s+/, '1. ': /^\d+[.)]\s+/, '! ': /^!\s+/ }
    // Pressing the same button again removes the marker (toggle).
    const allHave = lines.every((line) => !line.trim() || MATCH[prefix]?.test(line))
    let n = 0
    const next = lines
      .map((line) => {
        if (!line.trim()) return line
        if (allHave) return strip(line)
        n += 1
        return `${prefix === '1. ' ? `${n}. ` : prefix}${strip(line)}`
      })
      .join('\n')
    onChange({ ...value, text: body.slice(0, lineStart) + next + body.slice(lineEnd) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(lineStart, lineStart + next.length)
    })
  }

  return (
    <div className="space-y-1.5">
      {/* One box, so the toolbar touches the text field. */}
      <div>
        {!readOnly && (
          <div className="flex flex-wrap gap-1.5 rounded-t-lg border border-b-0 border-border bg-muted/40 p-1.5">
            {(
              [
                ['## ', Heading2, 'Tiêu đề mục', 'Dòng đang chọn thành tiêu đề mục (hiện trong Mục lục)'],
                ['### ', Heading3, 'Mục nhỏ', 'Dòng đang chọn thành mục nhỏ (thụt vào trong Mục lục)'],
                ['- ', List, 'Gạch đầu dòng', 'Các dòng đang chọn thành gạch đầu dòng'],
                ['1. ', ListOrdered, 'Đánh số', 'Các dòng đang chọn thành danh sách đánh số'],
                ['! ', Lightbulb, 'Ô lưu ý', 'Dòng đang chọn thành ô lưu ý nổi bật'],
              ] as const
            ).map(([prefix, Icon, label, title]) => (
              <button
                key={prefix}
                type="button"
                title={title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => formatLines(prefix)}
                className="inline-flex items-center gap-1 rounded-md bg-background px-2.5 py-1.5 text-xs font-medium shadow-sm ring-1 ring-border hover:bg-secondary"
              >
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
            <div className="ml-auto flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAddingLink(true)}
                className="inline-flex items-center gap-1 rounded-md bg-mv-journey-blue px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90"
              >
                <Radio className="size-3.5" /> Chèn video / FM / báo chí
              </button>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="inline-flex items-center gap-1 rounded-md bg-mv-journey-blue px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90"
              >
                <ImagePlus className="size-3.5" /> Tải / chèn ảnh
              </button>
            </div>
          </div>
        )}
        <textarea
          ref={bodyRef}
          aria-label="Nội dung bài"
          className={cn(AREA, 'font-mono text-[13px]', !readOnly && 'rounded-t-none')}
          rows={rows}
          value={value.text}
          disabled={readOnly}
          onFocus={() => (hasCursor.current = true)}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
        />
      </div>
      {formatNotice && (
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {formatNotice}
        </p>
      )}
      {issues.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <p className="flex items-center gap-1.5 font-medium">
            <AlertCircle className="size-4 shrink-0" /> Cần sửa trước khi lưu ({issues.length})
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[13px]">
            {issues.slice(0, 5).map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Mỗi đoạn cách nhau một dòng trống. <code>## </code> tiêu đề mục, <code>### </code> mục nhỏ, <code>- </code> gạch đầu dòng, <code>1. </code> danh sách đánh số,{' '}
        <code>! </code> ô lưu ý, <code>&gt; </code> trích dẫn. Dòng <code>[[#1 Ảnh: …]]</code> là ảnh, video, FM, báo chí hoặc khối đặc biệt: kéo dòng đó lên xuống để đổi vị trí, xoá dòng để bỏ.
      </p>
      <BodyImagesPanel edit={value} media={media} readOnly={readOnly} onChange={onChange} />
      <LinkBlocksPanel edit={value} readOnly={readOnly} onChange={onChange} />
      {addingLink && (
        <LinkBlockDialog
          onClose={() => setAddingLink(false)}
          onSave={(block) => {
            setAddingLink(false)
            insertBlocks([block])
          }}
        />
      )}
      {pendingGroup && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Chọn kiểu trình bày ảnh">
          <div className="w-full max-w-2xl space-y-4 rounded-xl bg-card p-5 shadow-xl">
            <div>
              <h2 className="font-display text-base font-semibold">Trình bày {pendingGroup.length} ảnh này thế nào?</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Ảnh không bị cắt ở kiểu nào. Đổi lại lúc nào cũng được ở mục “Ảnh trong bài” bên dưới ô nội dung.</p>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {pendingGroup.map((o) => (
                // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                <img key={o.id} src={optimizedSrc(o.url, 256)} alt="" className="h-16 w-auto shrink-0 rounded-md bg-muted object-contain" />
              ))}
            </div>
            <LayoutPicker onChange={chooseLayout} />
            <div className="flex justify-end">
              <button type="button" onClick={() => setPendingGroup(null)} className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary">
                Huỷ, không chèn
              </button>
            </div>
          </div>
        </div>
      )}
      {picking && <LibraryDialog onPick={(option) => insertImages([option])} onPickMany={insertImages} onClose={() => setPicking(false)} />}
    </div>
  )
}
