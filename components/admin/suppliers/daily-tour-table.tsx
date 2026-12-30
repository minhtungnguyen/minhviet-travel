import { ExternalLink } from 'lucide-react'
import { formatVnDate } from '@/lib/suppliers/documents/model'
import type { SheetProgram } from '@/lib/supplier-sheets/model'
import { cn } from '@/lib/utils'

const money = (v?: number) => (v === undefined ? '—' : v.toLocaleString('vi-VN'))
const CHIP = 'rounded-full px-2 py-0.5 text-xs font-semibold'

function Margin({ adult, agentAdult }: { adult?: number; agentAdult?: number }) {
  if (adult === undefined || agentAdult === undefined) return <>—</>
  return <span className={cn('font-semibold', adult > agentAdult ? 'text-emerald-700' : 'text-red-700')}>{money(adult - agentAdult)} <span className="text-xs font-normal text-muted-foreground">{Math.round((1 - agentAdult / adult) * 100)}%</span></span>
}

function Name({ p }: { p: SheetProgram }) {
  return (
    <>
      <span className="font-medium">{p.daily!.code && <span className="mr-1 font-mono text-xs font-semibold text-blue-900">{p.daily!.code}</span>}{p.name}</span>
      {!p.daily!.code && <span className={cn(CHIP, 'ml-1.5 whitespace-nowrap bg-amber-100 text-amber-900')}>Chưa có mã</span>}
      {p.links[0] && <a href={p.links[0]} target="_blank" rel="noreferrer noopener" className="ml-1.5 inline-flex items-center gap-0.5 whitespace-nowrap text-xs text-primary hover:underline">Chương trình <ExternalLink className="size-3" aria-hidden /></a>}
      {(p.remark || p.note) && <span className="block text-xs text-muted-foreground">{[p.section, p.remark, p.note].filter(Boolean).join(' · ')}</span>}
    </>
  )
}

/** Tours that run every day: one price each, agent price = our cost. Only rendered for people who may see costs. */
export function DailyTourTable({ programs, today }: { programs: SheetProgram[]; today: string }) {
  const { table } = programs[0].daily!
  const over = table.validTo !== undefined && table.validTo < today
  return (
    <div className="text-sm">
      <div className="flex flex-wrap gap-1.5">
        <span className={cn(CHIP, over ? 'bg-red-100 text-red-800' : 'bg-emerald-50 text-emerald-800')}>
          {over ? `Giá đã hết hạn ${formatVnDate(table.validTo)}` : [table.validFrom && `Áp dụng từ ${formatVnDate(table.validFrom)}`, table.validTo ? `đến ${formatVnDate(table.validTo)}` : 'chưa ghi ngày hết hạn'].filter(Boolean).join(', ')}
        </span>
        {table.holiday && <span className={cn(CHIP, 'bg-amber-100 text-amber-900')}>Lễ, Tết phụ thu {table.holiday}</span>}
        {table.areas.map((a) => <span key={a.name} className={cn(CHIP, 'bg-muted font-medium text-muted-foreground')}>Đón {a.name}: {a.fee ? `+${money(a.fee)}đ` : 'không phụ thu'}</span>)}
      </div>
      {table.childPolicy && <p className="mt-1.5 text-xs text-muted-foreground">Trẻ em: {table.childPolicy.replace(/^-\s*/, '')}</p>}
      {over && <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">Không dùng giá này để báo khách.</p>}

      <table className="mt-2 hidden w-full text-left sm:table">
        <thead className="align-bottom text-xs text-muted-foreground">
          <tr>
            <th className="py-1.5 pr-3 font-medium">Tour</th>
            {['Bán lẻ người lớn', 'Bán lẻ trẻ em', 'Giá vốn người lớn', 'Giá vốn trẻ em', 'Lãi gộp người lớn'].map((h) => <th key={h} className="w-24 px-2 text-right font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {programs.map((p) => (
            <tr key={p.key} className="border-t border-border/60 align-top tabular-nums">
              <td className="py-2 pr-3"><Name p={p} /></td>
              <td className="px-2 py-2 text-right">{money(p.daily!.adult)}</td>
              <td className="px-2 py-2 text-right">{money(p.daily!.child)}</td>
              <td className="px-2 py-2 text-right font-semibold">{money(p.daily!.agentAdult)}</td>
              <td className="px-2 py-2 text-right font-semibold">{money(p.daily!.agentChild)}</td>
              <td className="px-2 py-2 text-right"><Margin {...p.daily!} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-2 divide-y divide-border sm:hidden">
        {programs.map((p) => (
          <li key={p.key} className="py-2.5">
            <Name p={p} />
            <dl className="mt-1 grid grid-cols-[auto_1fr_1fr] gap-x-3 text-right text-xs tabular-nums">
              <dt className="text-left text-muted-foreground" /><dd className="text-muted-foreground">Người lớn</dd><dd className="text-muted-foreground">Trẻ em</dd>
              <dt className="text-left text-muted-foreground">Bán lẻ</dt><dd>{money(p.daily!.adult)}</dd><dd>{money(p.daily!.child)}</dd>
              <dt className="text-left text-muted-foreground">Giá vốn</dt><dd className="font-semibold">{money(p.daily!.agentAdult)}</dd><dd className="font-semibold">{money(p.daily!.agentChild)}</dd>
              <dt className="text-left text-muted-foreground">Lãi gộp</dt><dd><Margin {...p.daily!} /></dd><dd />
            </dl>
          </li>
        ))}
      </ul>
    </div>
  )
}
