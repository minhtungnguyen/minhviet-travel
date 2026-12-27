import { escapeTelegramHtml, getOpsTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { aiWorker, type AiWorker, type AiWorkerKey } from '@/lib/ai-hub/registry'

/**
 * Tells "Nhóm Vận hành" when an AI's unattended run fails (owner 22/12/2026).
 * Shared by every AI in the registry. One message per run, never one per item.
 */
export type AiFailure = { what: string; reason: string }

const adminUrl = (w: AiWorker) => `${(process.env.APP_URL || 'https://minhviettravel.com').replace(/\/$/, '')}${w.href}`
const clean = (v: string, max: number) => escapeTelegramHtml(v.replace(/\s+/g, ' ').trim().slice(0, max))

export function buildAiFailureTelegram(name: string, failures: AiFailure[], total: number, url: string): string | null {
  if (failures.length === 0) return null
  return [
    `⚠️ <b>[${clean(name, 60).toLocaleUpperCase('vi')} - CÓ LỖI]</b>`,
    `${failures.length}/${total} việc của lượt tự động hôm nay chưa xong.`,
    ...failures.slice(0, 5).map((f) => `• <b>${clean(f.what, 120)}</b>: ${clean(f.reason, 200)}`),
    'Mở trang bên dưới, bấm "Chạy lại" ở việc bị lỗi.',
    `🔗 ${url}`,
  ].join('\n')
}

/** The run could not even start (database or settings fault). */
export function buildAiCrashTelegram(name: string, reason: string, url: string): string {
  return [`⚠️ <b>[${clean(name, 60).toLocaleUpperCase('vi')} - KHÔNG CHẠY ĐƯỢC]</b>`, 'Lượt tự động hôm nay chưa làm được việc nào.', `Chi tiết: ${clean(reason, 300)}`, `🔗 ${url}`].join('\n')
}

/** Best effort: a Telegram outage must never change a run's outcome. */
async function send(html: string | null) {
  const telegram = html ? getOpsTelegramConfig() : null
  if (!html || !telegram) return
  await sendTelegramMessage(telegram, html).catch((e) => console.error('[ai-hub] ops telegram failed', { message: e instanceof Error ? e.message : 'unknown' }))
}

export async function notifyAiFailures(key: AiWorkerKey, failures: AiFailure[], total: number) {
  const w = aiWorker(key)
  await send(buildAiFailureTelegram(w.name, failures, total, adminUrl(w)))
}

export async function notifyAiRunCrashed(key: AiWorkerKey, reason: string) {
  const w = aiWorker(key)
  await send(buildAiCrashTelegram(w.name, reason, adminUrl(w)))
}
