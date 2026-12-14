import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'
import { htmlToPlainText } from '@/lib/ai-import/text'

/**
 * Turns uploaded files into what Claude reads + what code checks against.
 *
 * - .docx: the API does not read Word files, so the text and tables are
 *   pulled out here (mammoth) and sent as text. Pictures inside the Word
 *   file are skipped in this first version (staff add photos by hand).
 * - .pdf: sent as a PDF document (Claude sees the pages, tables and
 *   images); its text layer is also extracted (unpdf) so quotes can be
 *   checked by code. A scanned PDF has no text layer: quotes are then
 *   checked by eye.
 * - images (poster, photo of a price table): resized and sent as images.
 *   No text to check against: the reviewer compares with the picture.
 * - .xlsx (Excel price tables): every visible sheet, merged cells resolved,
 *   dates and money written out (lib/ai-import/xlsx.ts), sent as text, so
 *   quotes are checked by code like a Word file.
 * - .txt / .csv: sent as text.
 */

export const AI_IMPORT_MAX_FILES = 5
export const AI_IMPORT_MAX_FILE_MB = 20
export const AI_IMPORT_MAX_TOTAL_MB = 24

export type SourceKind = 'docx' | 'xlsx' | 'pdf' | 'image' | 'text'

export function detectSourceKind(name: string, mime: string): SourceKind | null {
  const lower = name.toLowerCase()
  if (lower.endsWith('.docx') || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx'
  if (/\.xls[xm]$/.test(lower) || mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || mime === 'application/vnd.ms-excel.sheet.macroEnabled.12') return 'xlsx'
  if (lower.endsWith('.pdf') || mime === 'application/pdf') return 'pdf'
  if (/\.(jpe?g|png|webp|gif|heic|heif)$/.test(lower) || mime.startsWith('image/')) return 'image'
  if (/\.(txt|csv|md)$/.test(lower) || mime.startsWith('text/')) return 'text'
  return null
}

export type PreparedSource = {
  name: string
  kind: SourceKind
  /** Text code can search for the model's quotes; empty for images and scanned PDFs. */
  text: string
  blocks: Anthropic.Beta.BetaContentBlockParam[]
}

async function docxToText(buffer: Buffer): Promise<string> {
  const mammoth = await import('mammoth')
  const { value } = await mammoth.convertToHtml({ buffer }, { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) })
  return htmlToPlainText(value)
}

async function pdfToText(buffer: Buffer): Promise<string> {
  try {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(buffer))
    const { text } = await extractText(pdf, { mergePages: true })
    return String(text ?? '').trim()
  } catch {
    return ''
  }
}

async function imageToJpeg(buffer: Buffer): Promise<Buffer> {
  const sharp = (await import('sharp')).default
  // 1568 px on the long side is what the API reads anyway; JPEG keeps it small.
  return sharp(buffer, { failOn: 'none' }).rotate().resize({ width: 1568, height: 1568, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer()
}

export async function prepareSource(file: { name: string; mime: string; data: Buffer }): Promise<PreparedSource> {
  const kind = detectSourceKind(file.name, file.mime)
  if (!kind) throw new Error(`Chưa đọc được loại file "${file.name}" (nhận .docx, .xlsx, .pdf, ảnh JPG/PNG/WebP, .txt).`)
  const title = `=== FILE: ${file.name} ===`
  if (kind === 'docx') {
    const text = await docxToText(file.data)
    if (!text) throw new Error(`File "${file.name}" không có chữ (có thể chỉ chứa ảnh). Hãy xuất ra PDF rồi tải lại.`)
    return { name: file.name, kind, text, blocks: [{ type: 'text', text: `${title}\n${text}` }] }
  }
  if (kind === 'xlsx') {
    const { xlsxToText } = await import('@/lib/ai-import/xlsx')
    const text = await xlsxToText(file.data)
    if (!text) throw new Error(`File Excel "${file.name}" không có ô nào có chữ (các sheet trống hoặc đều bị ẩn).`)
    return { name: file.name, kind, text, blocks: [{ type: 'text', text: `${title}\n${text}` }] }
  }
  if (kind === 'text') {
    const text = file.data.toString('utf8').trim()
    return { name: file.name, kind, text, blocks: [{ type: 'text', text: `${title}\n${text}` }] }
  }
  if (kind === 'pdf') {
    const text = await pdfToText(file.data)
    return {
      name: file.name,
      kind,
      text,
      blocks: [
        { type: 'text', text: title },
        { type: 'document', title: file.name, source: { type: 'base64', media_type: 'application/pdf', data: file.data.toString('base64') } },
      ],
    }
  }
  const jpeg = await imageToJpeg(file.data)
  return {
    name: file.name,
    kind,
    text: '',
    blocks: [
      { type: 'text', text: title },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg.toString('base64') } },
    ],
  }
}
