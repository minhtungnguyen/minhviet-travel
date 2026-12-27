import 'server-only'
import { SITE_URL } from '@/constants/seo'
import { callTelegram, telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { webhookSecret } from '@/lib/ai-marketing/telegram/card'

const WEBHOOK_URL = `${SITE_URL}/api/telegram/webhook`

/** Registers this website as the place Telegram sends messages to the bot (once), and returns the bot's name. */
export async function connectBot(): Promise<{ token: string; username: string }> {
  const token = telegramBotToken()
  if (!token) throw new Error('Máy chủ chưa có TELEGRAM_BOT_TOKEN.')
  const [me, hook] = await Promise.all([callTelegram<{ username: string }>('getMe'), callTelegram<{ url: string }>('getWebhookInfo')])
  // Another system may be using the bot: never take it over silently.
  if (hook.url && hook.url !== WEBHOOK_URL) throw new Error('Bot này đang nối với một hệ thống khác, nên chưa thay đổi gì. Báo kỹ thuật kiểm tra.')
  await callTelegram('setWebhook', { url: WEBHOOK_URL, secret_token: webhookSecret(token), allowed_updates: ['message', 'callback_query'], max_connections: 5, ...(hook.url ? {} : { drop_pending_updates: true }) })
  return { token, username: me.username }
}
