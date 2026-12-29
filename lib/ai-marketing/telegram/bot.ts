import 'server-only'

/** Thin Telegram Bot API caller. The token is part of the URL, so the URL is never logged or thrown. */
export function telegramBotToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null
}

export async function callTelegram<T = unknown>(method: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = telegramBotToken()
  if (!token) throw new Error('Máy chủ chưa có TELEGRAM_BOT_TOKEN.')
  let res: Response
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
  } catch {
    throw new Error('Không kết nối được Telegram.')
  }
  const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null
  if (!json?.ok) throw new Error(`Telegram báo lỗi: ${json?.description ?? res.status}`)
  return json.result as T
}

/** A file sent to the bot (at most 20 MB, Telegram's limit). The address carries the token, so it is never logged or thrown. */
export async function downloadTelegramFile(fileId: string): Promise<Buffer> {
  const file = await callTelegram<{ file_path?: string }>('getFile', { file_id: fileId })
  if (!file.file_path) throw new Error('Telegram không trả về ảnh.')
  try {
    const res = await fetch(`https://api.telegram.org/file/bot${telegramBotToken()}/${file.file_path}`, { signal: AbortSignal.timeout(30_000), cache: 'no-store' })
    if (res.ok) return Buffer.from(await res.arrayBuffer())
  } catch {
    // Same message below: the original error may hold the address.
  }
  throw new Error('Không tải được ảnh từ Telegram.')
}

export const sendHtml = (chatId: number, text: string, extra: Record<string, unknown> = {}) =>
  callTelegram<{ message_id: number }>('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra })
