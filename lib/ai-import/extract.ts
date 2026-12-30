import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'
import { cleanText, htmlToPlainText } from '@/lib/ai-import/text'
import { docToText, heicToJpeg, htmlFileToText, plainText, pptxToText, rtfToText, sniffFile, xlsToXlsx } from '@/lib/ai-import/office-text'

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
 * - images (poster, photo of a price table, iPhone .heic): resized and sent
 *   as images. No text to check against: the reviewer compares with the picture.
 * - .xlsx (Excel price tables): every visible sheet, merged cells resolved,
 *   dates and money written out (lib/ai-import/xlsx.ts), sent as text, so
 *   quotes are checked by code like a Word file. Old .xls is converted first.
 * - .doc, .rtf, .pptx, .html, .txt / .csv: their text (lib/ai-import/office-text.ts).
 */

/** How the file is checked later: with its text, or by eye. .doc / .rtf / .pptx count as 'docx', .xls as 'xlsx'. */
export type SourceKind = 'docx' | 'xlsx' | 'pdf' | 'image' | 'text'

/** What to tell the uploader; null = readable. */
export function unreadableReason(name: string, data: Buffer): string | null {
  if (sniffFile(name, data)) return null
  return `Chưa đọc được file "${name}". Nhận Word, Excel, PowerPoint, PDF, ảnh (cả ảnh iPhone) và file chữ. File .ppt cũ, .pages hay file nén: mở ra rồi xuất thành PDF.`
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
    return cleanText(String(text ?? '')).trim()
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
  const type = sniffFile(file.name, file.data)
  if (!type) throw new Error(unreadableReason(file.name, file.data)!)
  const title = `=== FILE: ${file.name} ===`
  const asText = (kind: SourceKind, raw: string): PreparedSource => {
    const text = cleanText(raw)
    return { name: file.name, kind, text, blocks: [{ type: 'text', text: `${title}\n${text}` }] }
  }
  if (type === 'xlsx' || type === 'xls') {
    const { xlsxToText } = await import('@/lib/ai-import/xlsx')
    const text = await xlsxToText(type === 'xls' ? await xlsToXlsx(file.data) : file.data)
    if (!text) throw new Error(`File Excel "${file.name}" không có ô nào có chữ (các sheet trống hoặc đều bị ẩn).`)
    return asText('xlsx', text)
  }
  if (type === 'docx' || type === 'doc' || type === 'rtf' || type === 'pptx') {
    const read = { docx: docxToText, doc: docToText, rtf: async (data: Buffer) => rtfToText(data), pptx: pptxToText }[type]
    const text = await read(file.data)
    if (!text) throw new Error(`File "${file.name}" không có chữ (có thể chỉ chứa ảnh). Hãy xuất ra PDF rồi tải lại.`)
    return asText('docx', text)
  }
  if (type === 'text' || type === 'html') return asText('text', type === 'html' ? htmlFileToText(file.data) : plainText(file.data))
  if (type === 'pdf') {
    const text = await pdfToText(file.data)
    return {
      name: file.name,
      kind: 'pdf',
      text,
      blocks: [
        { type: 'text', text: title },
        { type: 'document', title: file.name, source: { type: 'base64', media_type: 'application/pdf', data: file.data.toString('base64') } },
      ],
    }
  }
  const jpeg = await imageToJpeg(type === 'heic' ? await heicToJpeg(file.data) : file.data)
  return {
    name: file.name,
    kind: 'image',
    text: '',
    blocks: [
      { type: 'text', text: title },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg.toString('base64') } },
    ],
  }
}
