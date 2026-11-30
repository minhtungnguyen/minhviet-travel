'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, Download, FileUp } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { importGroupToursAction } from '@/app/admin/tour-ghep/actions'
import { DEPARTURE_CSV_COLUMNS, parseDepartureCsv, parseImportJson } from '@/lib/group-tours/import-format'
import type { ImportSummary } from '@/modules/group-tours/application/group-tour.service'

const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-[12px] leading-relaxed outline-none focus:border-primary'

const CSV_EXAMPLE = `${DEPARTURE_CSV_COLUMNS.join(',')}
dai-loan-cao-hung-dai-trung-dai-bac,20/01/2027,14.990.000,90%,,25%,,,,,OPEN,
dai-loan-cao-hung-dai-trung-dai-bac,27/01/2027,14.990.000,90%,,25%,,,,8,OPEN,`

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Bulk import: paste or upload a JSON file of whole tours (the "AI Import"
 * format) or a CSV of dates, check the preview, then import. New tours come
 * in as drafts; existing tours keep their status and get dates merged.
 */
export function GroupTourImport({ websiteId, setupMissing, exportJson }: { websiteId: string; setupMissing: boolean; exportJson: string }) {
  const [kind, setKind] = useState<'json' | 'csv'>('json')
  const [text, setText] = useState('')
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<ImportSummary | null>(null)

  const preview = useMemo(() => {
    if (!text.trim()) return null
    if (kind === 'json') {
      const parsed = parseImportJson(text)
      if (!parsed.ok) return { ok: false as const, issues: parsed.issues }
      return {
        ok: true as const,
        rows: parsed.file.tours.map((t) => ({
          name: t.name,
          detail: `${t.market === 'DOMESTIC' ? 'Trong nước' : 'Quốc tế'} · ${t.durationDays}N${t.durationNights}Đ · ${t.departures.length} ngày khởi hành`,
        })),
      }
    }
    const parsed = parseDepartureCsv(text)
    if (!parsed.ok) return { ok: false as const, issues: parsed.issues }
    const counts = new Map<string, number>()
    for (const r of parsed.rows) counts.set(r.tour, (counts.get(r.tour) ?? 0) + 1)
    return { ok: true as const, rows: [...counts].map(([name, n]) => ({ name, detail: `${n} ngày` })) }
  }, [kind, text])

  async function readFile(file: File) {
    setText(await file.text())
    setKind(file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'json')
    setSummary(null)
  }

  function submit() {
    setError(null)
    setSummary(null)
    startTransition(async () => {
      const result = await importGroupToursAction(websiteId, kind, text)
      if (!result.ok) return setError(result.message)
      setSummary(result.summary)
    })
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href="/admin/tour-ghep" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Danh sách tour ghép
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">Nhập tour ghép hàng loạt</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          JSON: cả tour (dùng cho AI Import, mỗi tour tự vào đúng mục Quốc tế hoặc Trong nước theo trường market). CSV: chỉ cập nhật lịch
          khởi hành. Tour mới vào ở dạng nháp; tour đã có giữ trạng thái và được gộp ngày (không xóa ngày cũ). Định dạng chi tiết: docs/tour-ghep/dinh-dang-nhap-du-lieu.md.
        </p>
      </div>

      {setupMissing && (
        <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm">
          Cơ sở dữ liệu chưa có bảng tour ghép (migration 0031). Có thể kiểm tra file ở đây, nhưng chưa nhập được.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-secondary p-1 text-sm">
          {(['json', 'csv'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-full px-4 py-1.5 font-medium ${k === kind ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              {k === 'json' ? 'JSON cả tour' : 'CSV lịch khởi hành'}
            </button>
          ))}
        </div>
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary">
          <FileUp className="size-4" /> Chọn file
          <input type="file" accept=".json,.csv,application/json,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
        </label>
        <button type="button" onClick={() => download('tour-ghep-hien-tai.json', exportJson, 'application/json')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary">
          <Download className="size-4" /> Tải JSON tour hiện có
        </button>
        <button type="button" onClick={() => download('mau-lich-khoi-hanh.csv', CSV_EXAMPLE, 'text/csv')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary">
          <Download className="size-4" /> CSV mẫu
        </button>
      </div>

      <textarea
        rows={14}
        className={AREA}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setSummary(null)
        }}
        placeholder={kind === 'json' ? '{ "format": "minhviet.group-tours.v1", "tours": [ ... ] }' : CSV_EXAMPLE}
      />

      {preview && !preview.ok && (
        <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p className="font-semibold">File chưa hợp lệ:</p>
          <ul className="mt-1 list-disc pl-5">
            {preview.issues.map((i, n) => (
              <li key={n}>
                {i.where}: {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview?.ok && (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm font-semibold">Xem trước: {preview.rows.length} {kind === 'json' ? 'tour' : 'tour được cập nhật lịch'}</p>
          <ul className="mt-2 divide-y divide-border text-sm">
            {preview.rows.map((r, n) => (
              <li key={n} className="flex justify-between gap-4 py-1.5">
                <span>{r.name}</span>
                <span className="text-muted-foreground">{r.detail}</span>
              </li>
            ))}
          </ul>
          <MVButton type="button" className="mt-4" loading={pending} disabled={setupMissing} onClick={submit}>
            Nhập vào hệ thống
          </MVButton>
        </div>
      )}

      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
      {summary && (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-success">
            <CheckCircle2 className="size-4" /> Đã nhập: {summary.created.length} tour mới (nháp), {summary.updated.length} tour cập nhật, {summary.skipped.length} bỏ qua.
          </p>
          {[...summary.created, ...summary.updated].map((t) => (
            <p key={t.id}>
              <Link href={`/admin/tour-ghep/${t.id}`} className="text-primary hover:underline">
                {t.name}
              </Link>
            </p>
          ))}
          {summary.skipped.map((s, n) => (
            <p key={n} className="text-destructive">
              Bỏ qua {s.name}: {s.reason}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
