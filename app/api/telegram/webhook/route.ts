import { NextResponse, type NextRequest } from 'next/server'
import { telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { safeEqual, webhookSecret } from '@/lib/ai-marketing/telegram/card'
import { handleUpdate, type TelegramUpdate } from '@/lib/ai-marketing/telegram/approval'

export const dynamic = 'force-dynamic'

/**
 * Button presses and replies from Telegram (Duyệt bài qua Telegram).
 * Telegram repeats our secret in a header; anything without it is refused.
 * Always 200 after that, so Telegram does not repeat an action that failed.
 */
export async function POST(req: NextRequest) {
  const token = telegramBotToken()
  if (!token) return NextResponse.json({ ok: false }, { status: 503 })
  if (!safeEqual(req.headers.get('x-telegram-bot-api-secret-token') ?? '', webhookSecret(token))) return NextResponse.json({ ok: false }, { status: 401 })
  try {
    await handleUpdate((await req.json()) as TelegramUpdate)
  } catch (error) {
    console.error('[telegram-duyet-bai] update failed', error instanceof Error ? error.message : 'unknown')
  }
  return NextResponse.json({ ok: true })
}
