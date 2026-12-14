import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { cellRef, formatNumber, readStyles, serialToDate, xlsxToText } from '@/lib/ai-import/xlsx'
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
