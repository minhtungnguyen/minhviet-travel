import JSZip from 'jszip'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
import { pptxToText, plainText, rtfToText, sniffFile, xlsToXlsx } from '@/lib/ai-import/office-text'
import { prepareSource, unreadableReason } from '@/lib/ai-import/extract'
import { lightenOfficeFile } from '@/lib/ai-import/strip-media'
import { xlsxToText } from '@/lib/ai-import/xlsx'

const p = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`
/** A minimal Word file, with an optional photo. */
async function docx(body: string, photo?: Uint8Array) {
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  zip.file('word/_rels/document.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="img" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/a.png"/></Relationships>')
  const picture = photo
    ? '<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="img"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    : ''
  zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${picture}</w:body></w:document>`)
  if (photo) zip.file('word/media/a.png', photo)
  return Buffer.from(await zip.generateAsync({ type: 'uint8array' }))
}

describe('file type from the bytes, not the name', () => {
  it('sees through a wrong extension', async () => {
    expect(sniffFile('tour.doc', Buffer.from('{\\rtf1 x}'))).toBe('rtf')
    expect(sniffFile('tour.doc', await docx(p('a')))).toBe('docx')
    expect(sniffFile('khong-duoi', Buffer.from('Ngày 1: Hạ Long'))).toBe('text')
    expect(sniffFile('gia.xls', Buffer.from('<html><table><tr><td>1</td></tr></table></html>'))).toBe('xls')
    expect(sniffFile('anh.jpg', Buffer.from('\0\0\0\x18ftypheic', 'latin1'))).toBe('heic')
  })
  it('refuses what cannot be read, with a way out', () => {
    expect(sniffFile('clip.mp4', Buffer.from('\0\0\0\x18ftypmp42', 'latin1'))).toBeNull()
    expect(unreadableReason('clip.mp4', Buffer.from([0, 1, 2]))).toContain('xuất thành PDF')
  })
})

describe('RTF', () => {
  it('reads Vietnamese written as \\u with a fallback character, tables, and skips pictures', () => {
    const rtf = '{\\rtf1\\ansi\\ansicpg1258\\uc1{\\fonttbl{\\f0 Times;}}{\\*\\generator X;}\\pard Ng\\u224\\\'e0y 1: H\\u7841?i Ph\\u242?ng\\par {\\pict\\pngblip 89504e47}\\trowd S\\u225?ng\\cell Tham quan\\cell\\row }'
    expect(rtfToText(Buffer.from(rtf, 'latin1'))).toBe('Ngày 1: Hại Phòng\nSáng | Tham quan')
  })
})

describe('text in an old code page', () => {
  it('reads windows-1258 and UTF-16', () => {
    expect(plainText(Buffer.from([0x4e, 0x67, 0xe0, 0x79]))).toBe('Ngày')
    expect(plainText(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('Ngày', 'utf16le')]))).toBe('Ngày')
  })
})

describe('PowerPoint', () => {
  it('reads shown slides in deck order with table rows', async () => {
    const zip = new JSZip()
    zip.file('ppt/presentation.xml', '<p:sldIdLst><p:sldId id="1" r:id="b"/><p:sldId id="2" r:id="a"/><p:sldId id="3" r:id="c"/></p:sldIdLst>')
    zip.file('ppt/_rels/presentation.xml.rels', '<Relationship Id="a" Target="slides/slide1.xml"/><Relationship Id="b" Target="slides/slide2.xml"/><Relationship Id="c" Target="slides/slide3.xml"/>')
    zip.file('ppt/slides/slide1.xml', '<p:sld><a:tbl><a:tr h="1"><a:tc><a:p><a:r><a:t>Trưa</a:t></a:r></a:p></a:tc><a:tc><a:p><a:r><a:t>Ăn &amp; nghỉ</a:t></a:r></a:p></a:tc></a:tr></a:tbl></p:sld>')
    zip.file('ppt/slides/slide2.xml', '<p:sld><a:p><a:r><a:t>Ngày </a:t></a:r><a:r><a:t>1</a:t></a:r></a:p></p:sld>')
    zip.file('ppt/slides/slide3.xml', '<p:sld show="0"><a:p><a:r><a:t>Nội bộ</a:t></a:r></a:p></p:sld>')
    expect(await pptxToText(await zip.generateAsync({ type: 'nodebuffer' }))).toBe('--- Trang 1 ---\nNgày 1\n\n--- Trang 2 ---\nTrưa | Ăn & nghỉ')
  })
})

describe('old Excel', () => {
  it('follows the .xlsx rules: hidden sheets skipped', async () => {
    const XLSX = await import('@e965/xlsx')
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Ngày', 'Nội dung'], ['1', 'Tràng An']]), 'Lịch')
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['giá net']]), 'Nội bộ')
    book.Workbook = { Sheets: [{ Hidden: 0 }, { Hidden: 1 }] }
    const xls = Buffer.from(XLSX.write(book, { type: 'buffer', bookType: 'xls' }))
    expect(sniffFile('a.xls', xls)).toBe('xls')
    const text = await xlsxToText(await xlsToXlsx(xls))
    expect(text).toContain('1 | Tràng An')
    expect(text).not.toContain('net')
  })
})

describe('heavy Word file', () => {
  const photo = Uint8Array.from({ length: 60_000 }, (_, i) => (i * 7919) % 251)
  const asFile = (data: Buffer, name = 'tour.docx') => new File([new Uint8Array(data)], name)
  it('loses its photos, keeps its text, and gives the same bytes each time', async () => {
    const heavy = await docx(p('Ngày 1: Hải Phòng – Ninh Bình. '.repeat(20)), photo)
    const limit = 10_000 / 1024 / 1024
    const [a, b] = [await lightenOfficeFile(asFile(heavy), limit), await lightenOfficeFile(asFile(heavy), limit)]
    expect(a.removed).toBe(true)
    expect(a.file.size).toBeLessThan(heavy.length / 3)
    const data = Buffer.from(await a.file.arrayBuffer())
    expect(data.equals(Buffer.from(await b.file.arrayBuffer()))).toBe(true)
    const read = (d: Buffer) => prepareSource({ name: 'tour.docx', mime: '', data: d })
    expect((await read(data)).text).toBe((await read(heavy)).text)
  })
  it('stays as it is when small, or when the photos are the content', async () => {
    const small = asFile(await docx(p('a'), photo))
    expect((await lightenOfficeFile(small)).file).toBe(small)
    expect((await lightenOfficeFile(small, 0.001)).removed).toBe(false)
  })
})
