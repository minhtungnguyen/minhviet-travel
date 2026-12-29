import JSZip from 'jszip'
import { htmlToPlainText } from '@/lib/ai-import/text'

/**
 * Text of the file types other than .docx / .xlsx / .pdf (owner 29/12/2026:
 * "các đuôi không cứ đuôi file gì"). The type is read from the first bytes,
 * not from the name: many ".doc" files are really RTF, HTML or .docx inside.
 * Like opening the envelope instead of trusting the label on it.
 */

export type FileType = 'docx' | 'doc' | 'rtf' | 'pptx' | 'xlsx' | 'xls' | 'pdf' | 'image' | 'heic' | 'html' | 'text'

const starts = (data: Buffer, ...bytes: number[]) => bytes.every((b, i) => data[i] === b)
const has = (data: Buffer, text: string, encoding: BufferEncoding = 'latin1') => data.includes(Buffer.from(text, encoding))

/** null = a file nobody here can read (video, old PowerPoint, zip of files...). */
export function sniffFile(name: string, data: Buffer): FileType | null {
  const ext = name.toLowerCase().split('.').pop() ?? ''
  if (starts(data, 0x50, 0x4b)) {
    if (has(data, 'word/document')) return 'docx'
    if (has(data, 'xl/workbook')) return 'xlsx'
    if (has(data, 'ppt/presentation')) return 'pptx'
    return null
  }
  if (starts(data, 0xd0, 0xcf, 0x11, 0xe0)) {
    if (has(data, 'WordDocument', 'utf16le')) return 'doc'
    if (has(data, 'Workbook', 'utf16le') || has(data, 'Book', 'utf16le')) return 'xls'
    return null
  }
  const head = data.subarray(0, 1024).toString('latin1')
  if (head.includes('%PDF-')) return 'pdf'
  if (head.startsWith('{\\rtf')) return 'rtf'
  if (head.slice(4, 8) === 'ftyp') return /^(hei|hev|mif1|msf1)/.test(head.slice(8, 12)) ? 'heic' : head.slice(8, 12).startsWith('avi') ? 'image' : null
  const riffImage = head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP'
  if (starts(data, 0xff, 0xd8, 0xff) || head.startsWith('\x89PNG') || head.startsWith('GIF8') || riffImage || starts(data, 0x49, 0x49, 0x2a, 0) || starts(data, 0x4d, 0x4d, 0, 0x2a)) return 'image'
  if (/^\s*(\xef\xbb\xbf)?\s*<(!doctype html|html|\?xml|table|meta)/i.test(head)) return ext === 'xls' ? 'xls' : 'html'
  if (starts(data, 0xff, 0xfe) || starts(data, 0xfe, 0xff)) return 'text'
  // No zero byte in the first 4 KB = plain text, whatever the extension (.txt, .csv, .md, .eml...).
  return data.length > 0 && !data.subarray(0, 4096).includes(0) ? 'text' : null
}

export function plainText(data: Buffer): string {
  if (starts(data, 0xff, 0xfe)) return data.subarray(2).toString('utf16le').trim()
  if (starts(data, 0xfe, 0xff)) return new TextDecoder('utf-16be').decode(data).trim()
  const utf8 = data.toString('utf8')
  // Old Vietnamese Notepad files: not valid UTF-8, code page 1258.
  return (utf8.includes('\ufffd') ? new TextDecoder('windows-1258').decode(data).normalize('NFC') : utf8).replace(/^\ufeff/, '').trim()
}

const tidy = (text: string) =>
  text
    .replace(/\r\n?|\v|\f/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim().replace(/(\s*\|\s*)+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** Word 97–2003. Tables come out as tab-separated cells. */
export async function docToText(data: Buffer): Promise<string> {
  const { default: WordExtractor } = await import('word-extractor')
  const doc = await new WordExtractor().extract(data)
  return tidy([doc.getHeaders?.({ includeFooters: false }), doc.getBody(), doc.getTextboxes?.()].filter(Boolean).join('\n').replace(/\t/g, ' | ').normalize('NFC'))
}

/** Excel 97–2003 (or an HTML table saved as .xls) → .xlsx, so lib/ai-import/xlsx.ts applies the same reading rules. */
export async function xlsToXlsx(data: Buffer): Promise<Buffer> {
  const XLSX = await import('@e965/xlsx')
  const book = XLSX.read(data, { type: 'buffer', cellNF: true, cellFormula: false })
  return Buffer.from(XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Uint8Array)
}

const xmlText = (xml: string) =>
  xml
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')

const slideParagraphs = (xml: string) =>
  [...xml.matchAll(/<a:p[ >][\s\S]*?<\/a:p>/g)]
    .map((p) => xmlText([...p[0].matchAll(/<a:t(?: [^>]*)?>([\s\S]*?)<\/a:t>|<a:br\b[^>]*\/?>/g)].map((m) => m[1] ?? ' ').join('')).trim())
    .filter(Boolean)

/** Every shown slide, in slide order; table rows as "a | b". */
export async function pptxToText(data: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(data)
  const rels = (await zip.file('ppt/_rels/presentation.xml.rels')?.async('string')) ?? ''
  const deck = (await zip.file('ppt/presentation.xml')?.async('string')) ?? ''
  const targets = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [/\bId="([^"]+)"/.exec(m[0])?.[1], /\bTarget="([^"]+)"/.exec(m[0])?.[1]?.replace(/^\/?(ppt\/)?/, 'ppt/')]))
  const paths = [...deck.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].flatMap((m) => targets.get(m[1]) ?? [])
  const out: string[] = []
  for (const [i, path] of paths.entries()) {
    const xml = (await zip.file(path)?.async('string')) ?? ''
    if (!xml || /<p:sld\b[^>]*\bshow="(0|false)"/.test(xml)) continue
    const lines = xml
      .split(/(<a:tbl>[\s\S]*?<\/a:tbl>)/)
      .flatMap((part) =>
        part.startsWith('<a:tbl>')
          ? [...part.matchAll(/<a:tr[ >][\s\S]*?<\/a:tr>/g)].map((row) => [...row[0].matchAll(/<a:tc[ >][\s\S]*?<\/a:tc>/g)].map((cell) => slideParagraphs(cell[0]).join(' / ')).filter(Boolean).join(' | '))
          : slideParagraphs(part),
      )
      .filter(Boolean)
    if (lines.length) out.push(`--- Trang ${i + 1} ---\n${lines.join('\n')}`)
  }
  return out.join('\n\n')
}

const RTF_SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'fldinst', 'xmlnstbl', 'nonshppict'])
const RTF_CHAR: Record<string, string> = { par: '\n', line: '\n', sect: '\n', page: '\n', row: '\n', cell: ' | ', nestcell: ' | ', nestrow: '\n', tab: ' ', emdash: '—', endash: '–', bullet: '•', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', emspace: ' ', enspace: ' ' }

/** Small RTF reader: groups, \uN (with its fallback characters), \'hh in the file's code page, paragraphs and table cells. */
export function rtfToText(data: Buffer): string {
  const rtf = data.toString('latin1')
  const page = /\\ansicpg(\d+)/.exec(rtf)?.[1] ?? '1252'
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder(`windows-${page}`)
  } catch {
    decoder = new TextDecoder('windows-1252')
  }
  let out = ''
  let state = { skip: false, uc: 1 }
  const stack: (typeof state)[] = []
  let pendingFallback = 0
  const emit = (text: string) => {
    if (!state.skip) out += text
  }
  const token = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|([^\\{}\r\n]+)/gi
  for (let m = token.exec(rtf); m; m = token.exec(rtf)) {
    const [, word, arg, hex, symbol, brace, text] = m
    if (brace === '{') {
      stack.push(state)
      state = { ...state }
      pendingFallback = 0
    } else if (brace === '}') {
      state = stack.pop() ?? state
      pendingFallback = 0
    } else if (word) {
      if (word === 'u' && arg) {
        emit(String.fromCharCode((Number(arg) + 65536) % 65536))
        pendingFallback = state.uc
      } else if (word === 'uc') state.uc = Number(arg ?? 1)
      else if (word === 'bin' && arg) token.lastIndex += Number(arg)
      else if (RTF_SKIP.has(word)) state.skip = true
      else if (RTF_CHAR[word]) emit(RTF_CHAR[word])
    } else if (hex) {
      if (pendingFallback > 0) pendingFallback -= 1
      else emit(decoder.decode(Uint8Array.of(parseInt(hex, 16))))
    } else if (symbol) {
      if (symbol === '*') state.skip = true
      else if (symbol === '~') emit(' ')
      else if ('\\{}'.includes(symbol)) emit(symbol)
    } else if (text) {
      const cut = Math.min(pendingFallback, text.length)
      pendingFallback -= cut
      emit(text.slice(cut))
    }
  }
  return tidy(out.normalize('NFC'))
}

export const htmlFileToText = (data: Buffer) => htmlToPlainText(plainText(data).replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, ''))

/** iPhone photo → JPEG. The prebuilt image library has no HEIC decoder. */
export async function heicToJpeg(data: Buffer): Promise<Buffer> {
  const { default: convert } = await import('heic-convert')
  return Buffer.from(await convert({ buffer: data as unknown as ArrayBuffer, format: 'JPEG', quality: 0.92 }))
}
