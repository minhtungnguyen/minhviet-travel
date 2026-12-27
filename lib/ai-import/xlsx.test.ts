import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { cellAsShown, cellRef, formatNumber, readStyles, readWorkbook, readWorkbookAsShown, serialToDate, xlsxToText } from '@/lib/ai-import/xlsx'
import { buildCorpus, priceInQuote, verifyQuote } from '@/lib/ai-import/group-tours/checks'

// Hand-built .xlsx files (fake supplier price tables): what Excel writes, minus the extras.

type Sheet = { name: string; xml: string; hidden?: boolean }

async function workbook(sheets: Sheet[], shared: string[], stylesXml: string): Promise<Buffer> {
  const zip = new JSZip()
  zip.file(
    'xl/workbook.xml',
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
      .map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}"${s.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`)
      .join('')}</sheets></workbook>`,
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<Relationships>${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`,
  )
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet>${s.xml}</worksheet>`))
  zip.file('xl/sharedStrings.xml', `<sst>${shared.map((t) => `<si><t xml:space="preserve">${t}</t></si>`).join('')}</sst>`)
  zip.file('xl/styles.xml', stylesXml)
  return zip.generateAsync({ type: 'nodebuffer' })
}

// Style 0 general, 1 date (builtin 14), 2 money "#,##0", 3 percent (9), 4 custom date "dd/mm/yyyy"
const STYLES = `<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><cellXfs count="5"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="3"/><xf numFmtId="9"/><xf numFmtId="164"/></cellXfs></styleSheet>`

const s = (ref: string, i: number) => `<c r="${ref}" t="s"><v>${i}</v></c>`
const n = (ref: string, v: number, style = 0) => `<c r="${ref}" s="${style}"><v>${v}</v></c>`

describe('xlsx helpers', () => {
  it('reads cell references', () => {
    expect(cellRef('A1')).toEqual({ row: 0, col: 0 })
    expect(cellRef('AB12')).toEqual({ row: 11, col: 27 })
  })
  it('turns Excel serial dates into dd/mm/yyyy (1900 and 1904 systems)', () => {
    expect(serialToDate(46402)).toBe('15/01/2027')
    expect(serialToDate(46402 - 1462, true)).toBe('15/01/2027')
  })
  it('writes money with dots and percentages with %', () => {
    expect(formatNumber(14490000, 'number')).toBe('14.490.000')
    expect(formatNumber(0.9, 'percent')).toBe('90%')
    expect(formatNumber(2.5, 'number')).toBe('2,5')
  })
  it('knows which styles are dates or percentages', () => {
    expect(readStyles(STYLES)).toEqual(['number', 'date', 'number', 'percent', 'date'])
  })
})

describe('xlsxToText', () => {
  it('reads every visible sheet, repeats a price merged down, writes a header merged across once', async () => {
    const shared = ['LỊCH KHỞI HÀNH', 'GIÁ NGƯỜI LỚN', 'TRẺ EM', 'Bảng giá tour Quảng Châu 5N4Đ', 'Giá net nội bộ', 'Ngày &amp; giá']
    const sheet1 = `<sheetData>
      <row r="1">${s('A1', 3)}</row>
      <row r="2">${s('A2', 0)}${s('B2', 1)}${s('C2', 2)}</row>
      <row r="3">${n('A3', 46402, 1)}${n('B3', 11990000, 2)}${n('C3', 0.9, 3)}</row>
      <row r="4">${n('A4', 46409, 4)}</row>
      <row r="5">${n('A5', 46416, 4)}<c r="B5" s="2"><f>B3+500000</f><v>12490000</v></c></row>
    </sheetData><mergeCells count="3"><mergeCell ref="A1:C1"/><mergeCell ref="B3:B4"/><mergeCell ref="C3:C5"/></mergeCells>`
    const sheet2 = `<sheetData><row r="1">${s('A1', 4)}${n('B1', 9000000)}</row></sheetData>`
    const sheet3 = `<sheetData><row r="2"><c r="B2" t="inlineStr"><is><r><t>Tết </t></r><r><t>Nguyên Đán</t></r></is></c>${s('C2', 5)}</row></sheetData>`
    const text = await xlsxToText(
      await workbook(
        [
          { name: 'Giá 2027', xml: sheet1 },
          { name: 'Nội bộ', xml: sheet2, hidden: true },
          { name: 'Tết', xml: sheet3 },
        ],
        shared,
        STYLES,
      ),
    )
    expect(text).toBe(
      [
        '=== SHEET: Giá 2027 ===',
        'Bảng giá tour Quảng Châu 5N4Đ',
        'LỊCH KHỞI HÀNH | GIÁ NGƯỜI LỚN | TRẺ EM',
        '15/01/2027 | 11.990.000 | 90%',
        '22/01/2027 | 11.990.000 | 90%',
        '29/01/2027 | 12.490.000 | 90%',
        '',
        '=== SHEET: Tết ===',
        'Tết Nguyên Đán | Ngày & giá',
      ].join('\n'),
    )
    expect(text).not.toContain('Giá net')

    // The model quotes one row; code finds it and the price in it.
    const corpus = buildCorpus([{ name: 'gia.xlsx', kind: 'xlsx', text }])
    expect(verifyQuote('22/01/2027 | 11.990.000', corpus)).toBe('found')
    expect(priceInQuote(11_990_000, '22/01/2027 | 11.990.000')).toBe(true)
    expect(verifyQuote('22/01/2027 | 12.490.000', corpus)).toBe('not_found')
  })

  it('refuses a file that is not .xlsx', async () => {
    await expect(xlsxToText(Buffer.from('not a zip'))).rejects.toThrow(/không phải Excel/)
  })
})

describe('readWorkbookAsShown', () => {
  // 46351 = 25/11/2026: what Google Sheets stores when a person types the day list "11, 25".
  it('writes a day list the way it was typed', () => {
    expect(cellAsShown(46351, 'm", "d')).toBe('11, 25')
    expect(cellAsShown(43597, 'm, d, yy')).toBe('5, 12, 19')
    expect(cellAsShown(46128, 'd/m')).toBe('16/4')
    expect(cellAsShown(46128, 'dd" tháng "mm')).toBeNull()
    expect(cellAsShown(46128, '')).toBeNull()
  })

  it('leaves out hidden and squeezed rows, keeps line breaks, reads links on merged cells', async () => {
    const styles = `<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="m&quot;, &quot;d"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>`
    const xml = `<sheetData>
      <row r="1" ht="30">${s('A1', 0)}${n('B1', 46351, 1)}${s('C1', 1)}</row>
      <row r="2"/>
      <row r="3" ht="30">${s('B3', 1)}</row>
      <row r="4" hidden="1">${s('B4', 1)}</row>
      <row r="5" ht="1.5" customHeight="1">${s('B5', 1)}</row>
    </sheetData><mergeCells><mergeCell ref="C1:C3"/></mergeCells><hyperlinks><hyperlink r:id="rId1" ref="C1"/></hyperlinks>`
    const file = await workbook([{ name: 'LKH', xml }], ['TUYẾN A\n\n2 BỮA  LẨU', 'WORD'], styles)
    const zip = await JSZip.loadAsync(file)
    zip.file('xl/worksheets/_rels/sheet1.xml.rels', '<Relationships><Relationship Id="rId1" Target="https://docs.google.com/document/d/FAKE/edit?a=1&amp;b=2"/></Relationships>')
    const buffer = await zip.generateAsync({ type: 'nodebuffer' })
    const [sheet] = await readWorkbookAsShown(buffer)
    expect(sheet.rows).toEqual([['TUYẾN A\n2 BỮA LẨU', '11, 25', 'WORD'], ['', '', 'WORD'], ['', 'WORD', 'WORD']])
    expect(sheet.links.map((r) => r[2])).toEqual(Array(3).fill('https://docs.google.com/document/d/FAKE/edit?a=1&b=2'))
    // Every other reader keeps what it had.
    const [plain] = await readWorkbook(buffer)
    expect(plain).toEqual({ name: 'LKH', rows: [['TUYẾN A 2 BỮA LẨU', '25/11/2026', 'WORD'], ['', '', 'WORD'], ['', 'WORD', 'WORD'], ['', 'WORD'], ['', 'WORD']] })
  })
})
