import { escapeTelegramHtml } from '@/lib/telegram'
import { formatLeadTime } from '@/lib/leads/admin-leads'
import { maskCustomerText } from '@/lib/sales-assistant/privacy'
import { WORK_KIND_LABEL, type WorkItem } from '@/lib/work-items/work-items'

/**
 * Nhắc việc chăm sóc khách (CRM tháng 1, PR 5). Pure builders only: the
 * route app/api/cron/nhac-viec-khach does the I/O.
 *
 * Like the hotel front desk's morning sheet: every morning each person gets
 * "khách quá hạn" and "hẹn hôm nay"; during the day a bell rings once when a
 * promised call is about to be due.
 */

export type ReminderLead = {
  id: string
  fullName: string
  service: string
  nextAction: string
  dueAt: string
  assignedTo: string
}

/**
 * A row of "Lời hứa & việc cần làm" in the same shape, so one message lists
 * everything a person owes today. Staff may type or paste a phone number in
 * the task, so numbers and emails are masked before they reach Telegram.
 */
export function workReminder(w: WorkItem): ReminderLead {
  return {
    id: w.id,
    fullName: maskCustomerText(w.customerName || w.sourceLabel) || 'Việc chung',
    service: WORK_KIND_LABEL[w.kind],
    nextAction: maskCustomerText(w.title),
    dueAt: w.dueAt,
    assignedTo: w.assignedTo,
  }
}

export const SOON_WINDOW_MS = 2 * 60 * 60 * 1000

const vnDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d)

/** Overdue, due later today (Vietnam time), and due within the next 2 hours. */
export function bucketReminders(leads: ReminderLead[], now: Date) {
  const overdue: ReminderLead[] = []
  const today: ReminderLead[] = []
  const soon: ReminderLead[] = []
  for (const l of leads) {
    const due = new Date(l.dueAt)
    if (Number.isNaN(due.getTime())) continue
    if (due.getTime() < now.getTime()) overdue.push(l)
    else {
      if (vnDay(due) === vnDay(now)) today.push(l)
      if (due.getTime() - now.getTime() <= SOON_WINDOW_MS) soon.push(l)
    }
  }
  const byDue = (a: ReminderLead, b: ReminderLead) => a.dueAt.localeCompare(b.dueAt)
  return { overdue: overdue.sort(byDue), today: today.sort(byDue), soon: soon.sort(byDue) }
}

/** Group by assignee id ('' = chưa giao). */
export function groupByAssignee(leads: ReminderLead[]): Map<string, ReminderLead[]> {
  const out = new Map<string, ReminderLead[]>()
  for (const l of leads) out.set(l.assignedTo, [...(out.get(l.assignedTo) ?? []), l])
  return out
}

const line = (l: ReminderLead) => {
  const e = (v: string) => escapeTelegramHtml(v.replace(/\s+/g, ' ').trim())
  return `• ${e(formatLeadTime(l.dueAt))} · <b>${e(l.fullName)}</b>${l.service ? ` (${e(l.service)})` : ''}: ${e(l.nextAction)}`
}

/** Morning digest for the sales Telegram group. No phone/email: names and the task only. */
export function buildDigestTelegram(
  overdue: ReminderLead[],
  today: ReminderLead[],
  names: Record<string, string>,
  adminUrl: string,
  /** Set when some rows come from "Lời hứa & việc cần làm". */
  workUrl?: string,
): string | null {
  if (overdue.length === 0 && today.length === 0) return null
  const who = (id: string) => escapeTelegramHtml(id ? names[id] || 'Nhân viên khác' : 'Chưa giao')
  const parts = ['📋 <b>NHẮC VIỆC CHĂM SÓC KHÁCH HÔM NAY</b>']
  const section = (title: string, list: ReminderLead[]) => {
    if (list.length === 0) return
    parts.push('', `<b>${title} (${list.length})</b>`)
    for (const [id, items] of groupByAssignee(list)) {
      parts.push(`👤 ${who(id)}`)
      for (const l of items.slice(0, 15)) parts.push(line(l))
      if (items.length > 15) parts.push(`… và ${items.length - 15} khách khác`)
    }
  }
  section('⏰ Quá hạn', overdue)
  section('📅 Hẹn trong hôm nay', today)
  parts.push('', `Mở danh sách: ${escapeTelegramHtml(adminUrl)}`)
  if (workUrl) parts.push(`Lời hứa, việc cần làm: ${escapeTelegramHtml(workUrl)}`)
  return parts.join('\n')
}

/** One alert when a promised step is due within 2 hours. */
export function buildSoonTelegram(l: ReminderLead, assigneeName: string, adminUrl: string): string {
  return ['🔔 <b>SẮP ĐẾN HẠN</b>', line(l), `👤 ${escapeTelegramHtml(assigneeName || 'Chưa giao')}`, escapeTelegramHtml(adminUrl)].join('\n')
}

export function buildAssignedTelegram(customer: string, service: string, assigneeName: string, byName: string, adminUrl: string): string {
  const e = (v: string) => escapeTelegramHtml(v.replace(/\s+/g, ' ').trim())
  return [`👤 <b>GIAO KHÁCH</b>: ${e(customer)}${service ? ` (${e(service)})` : ''}`, `→ ${e(assigneeName)}${byName ? ` · giao bởi ${e(byName)}` : ''}`, e(adminUrl)].join('\n')
}

/** Personal email: the same lists, only for one person. */
export function buildPersonalDigestEmail(name: string, overdue: ReminderLead[], today: ReminderLead[], adminUrl: string, workUrl?: string): { subject: string; html: string } | null {
  if (overdue.length === 0 && today.length === 0) return null
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const rows = (list: ReminderLead[]) =>
    list
      .map((l) => `<li><strong>${esc(formatLeadTime(l.dueAt))}</strong> · ${esc(l.fullName)}${l.service ? ` (${esc(l.service)})` : ''}: ${esc(l.nextAction)}</li>`)
      .join('')
  const html = [
    `<p>Chào ${esc(name || 'bạn')},</p>`,
    overdue.length ? `<p><strong>Quá hạn (${overdue.length})</strong></p><ul>${rows(overdue)}</ul>` : '',
    today.length ? `<p><strong>Hẹn trong hôm nay (${today.length})</strong></p><ul>${rows(today)}</ul>` : '',
    `<p><a href="${esc(adminUrl)}">Mở Yêu cầu tư vấn</a></p>`,
    workUrl ? `<p><a href="${esc(workUrl)}">Mở Lời hứa &amp; việc cần làm</a></p>` : '',
  ].join('')
  return { subject: `[Nhắc việc] ${overdue.length} quá hạn, ${today.length} hẹn hôm nay`, html }
}
