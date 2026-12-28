import Link from 'next/link'
import { MapPin, MessageCircle, Phone, Send } from 'lucide-react'
import { REPORT_RANGE_LABEL, REPORT_RANGES, type CountRow, type ReportRange, type SourceReport } from '@/lib/leads/source-report'
import { cn } from '@/lib/utils'

const day = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-foreground tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-2 w-full rounded-full bg-secondary">
      <div className="h-2 rounded-full bg-mv-journey-blue" style={{ width: `${max && value ? Math.max(4, Math.round((value / max) * 100)) : 0}%` }} />
    </div>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-lg font-bold text-foreground">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-4 overflow-x-auto">{children}</div>
    </section>
  )
}

const Empty = () => <p className="text-sm text-muted-foreground">Chưa có dữ liệu trong kỳ này.</p>

function CountTable({ rows, keyLabel }: { rows: (CountRow & { clicks?: number })[]; keyLabel: string }) {
  if (rows.length === 0) return <Empty />
  const max = Math.max(...rows.map((r) => r.leads))
  const withClicks = rows.some((r) => r.clicks !== undefined)
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
          <th className="pb-2 font-semibold">{keyLabel}</th>
          <th className="hidden w-40 pb-2 sm:table-cell" />
          {withClicks && <th className="w-14 pb-2 sm:w-20 text-right font-semibold">Bấm</th>}
          <th className="w-14 pb-2 sm:w-20 text-right font-semibold">Khách</th>
          <th className="w-14 pb-2 sm:w-20 text-right font-semibold">Chốt</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-t border-border">
            <td className="py-2 pr-3 break-all text-foreground">{r.label}</td>
            <td className="hidden py-2 sm:table-cell">
              <Bar value={r.leads} max={max} />
            </td>
            {withClicks && <td className="py-2 text-right tabular-nums">{r.clicks || ''}</td>}
            <td className="py-2 text-right font-semibold tabular-nums">{r.leads}</td>
            <td className="py-2 text-right tabular-nums text-emerald-700">{r.won || ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function SourceReportView({ report, range, truncated }: { report: SourceReport; range: ReportRange; truncated: boolean }) {
  const maxChannel = Math.max(1, ...report.channels.map((c) => c.leads))
  const { totals } = report
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Nguồn khách</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Khách gửi yêu cầu tư vấn đến từ đâu: kênh, chiến dịch (link có UTM), trang khách vào đầu tiên và trang gửi form; cùng số lượt bấm Zalo / Gọi / Messenger / Chỉ đường. Không tính khách Spam và khách đã gộp. Nhân viên kinh doanh chỉ thấy số của khách mình phụ trách.
        </p>
      </div>

      <nav className="flex flex-wrap items-center gap-2" aria-label="Chọn kỳ báo cáo">
        {REPORT_RANGES.map((r) => (
          <Link
            key={r}
            href={`/admin/nguon-khach?ky=${r}`}
            className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', r === range ? 'bg-mv-journey-blue text-white ring-mv-journey-blue' : 'bg-card text-foreground ring-border hover:bg-secondary')}
          >
            {REPORT_RANGE_LABEL[r]}
          </Link>
        ))}
        <span className="text-xs text-muted-foreground">
          {day.format(new Date(report.from))} – {day.format(new Date(report.to))}
        </span>
      </nav>

      {truncated && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Kỳ này có quá nhiều yêu cầu, báo cáo chỉ tính 5.000 yêu cầu mới nhất. Hãy chọn kỳ ngắn hơn.</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Yêu cầu tư vấn" value={totals.leads} hint={totals.spam ? `Đã bỏ ${totals.spam} spam` : undefined} />
        <Stat label="Đã chốt" value={totals.won} hint={totals.leads ? `${Math.round((totals.won / totals.leads) * 100)}% số yêu cầu` : undefined} />
        <Stat label="Có gắn chiến dịch" value={totals.withCampaign} hint="Khách từ link hoặc mã bài có tên chiến dịch" />
        <Stat label="Lượt bấm liên hệ" value={totals.clicks} hint="Zalo, Gọi, Messenger, Chỉ đường" />
      </div>

      <Section title="Theo kênh" note="“Kênh lần cuối” là nơi khách đến ngay trước khi gửi form; “lần đầu” là nơi khách biết đến web lần đầu trong 30 ngày.">
        {report.channels.length === 0 ? (
          <Empty />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 font-semibold">Kênh</th>
                <th className="hidden w-32 pb-2 sm:table-cell" />
                <th className="pb-2 text-right font-semibold">Khách (lần cuối)</th>
                <th className="pb-2 text-right font-semibold">Lần đầu</th>
                <th className="pb-2 text-right font-semibold">Chốt</th>
                <th className="pb-2 pl-3 text-right font-semibold" title="Zalo"><MessageCircle className="ml-auto size-4" aria-label="Zalo" /></th>
                <th className="pb-2 text-right font-semibold" title="Gọi"><Phone className="ml-auto size-4" aria-label="Gọi" /></th>
                <th className="pb-2 text-right font-semibold" title="Messenger"><Send className="ml-auto size-4" aria-label="Messenger" /></th>
                <th className="pb-2 text-right font-semibold" title="Chỉ đường"><MapPin className="ml-auto size-4" aria-label="Chỉ đường" /></th>
              </tr>
            </thead>
            <tbody>
              {report.channels.map((c) => (
                <tr key={c.channel} className="border-t border-border">
                  <td className="py-2 pr-3 font-medium text-foreground">
                    <Link href={`/admin/leads?giai_doan=all&nguon=${c.channel}`} className="hover:text-mv-journey-blue hover:underline">
                      {c.label}
                    </Link>
                  </td>
                  <td className="hidden py-2 sm:table-cell">
                    <Bar value={c.leads} max={maxChannel} />
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">{c.leads}</td>
                  <td className="py-2 text-right tabular-nums text-muted-foreground">{c.firstTouchLeads}</td>
                  <td className="py-2 text-right tabular-nums text-emerald-700">{c.won || ''}</td>
                  <td className="py-2 text-right tabular-nums">{c.clicks.zalo || ''}</td>
                  <td className="py-2 text-right tabular-nums">{c.clicks.phone || ''}</td>
                  <td className="py-2 text-right tabular-nums">{c.clicks.messenger || ''}</td>
                  <td className="py-2 text-right tabular-nums">{c.clicks.map || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Theo chiến dịch" note="Từ link có tên chiến dịch (bài Facebook, Zalo OA, quảng cáo) và từ mã bài khách nhắn. “Bấm” là lượt bấm Zalo, Gọi, Messenger, Chỉ đường của khách đến từ link đó.">
        <CountTable rows={report.campaigns} keyLabel="Chiến dịch · nguồn / phương tiện" />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Trang khách vào đầu tiên">
          <CountTable rows={report.landingPages} keyLabel="Trang" />
        </Section>
        <Section title="Trang gửi form">
          <CountTable rows={report.formPages} keyLabel="Trang" />
        </Section>
      </div>

      <Section title="Lượt bấm liên hệ theo trang">
        {report.clickPages.length === 0 ? (
          <Empty />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 font-semibold">Trang</th>
                <th className="pb-2 text-right font-semibold">Zalo</th>
                <th className="pb-2 text-right font-semibold">Gọi</th>
                <th className="pb-2 text-right font-semibold">Messenger</th>
                <th className="pb-2 text-right font-semibold">Chỉ đường</th>
                <th className="pb-2 text-right font-semibold">Tổng</th>
              </tr>
            </thead>
            <tbody>
              {report.clickPages.map((p) => (
                <tr key={p.path} className="border-t border-border">
                  <td className="py-2 pr-3 break-all">{p.path}</td>
                  <td className="py-2 text-right tabular-nums">{p.zalo || ''}</td>
                  <td className="py-2 text-right tabular-nums">{p.phone || ''}</td>
                  <td className="py-2 text-right tabular-nums">{p.messenger || ''}</td>
                  <td className="py-2 text-right tabular-nums">{p.map || ''}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{p.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </div>
  )
}
