import type { ProductArea } from '@/lib/ai-marketing/config'
import SCHEDULES_JSON from '@/lib/ai-hub/schedules.json'

/**
 * Danh bạ AI: every AI the company runs, one entry each (owner 22/12/2026: the
 * control room must still coordinate well with 20 AIs). The overview screen,
 * the menu permission, the cost total and the failure alerts read this list,
 * none of them names an AI itself.
 *
 * To add an AI:
 *  1. add an entry here;
 *  2. add its reader in lib/ai-hub/sources.ts (TypeScript refuses to build
 *     without one) that turns its own table into WorkerRun rows;
 *  3. if it runs by the clock, add a line in schedules.json: the next deploy
 *     puts it in the VPS crontab, and a test keeps two AIs from starting at
 *     the same time.
 * Like a staff directory: a new colleague gets a line with their job, hours
 * and budget, and the duty board picks them up by itself.
 */

export type Schedule = {
  key: string
  name: string
  detail: string
  /** Once a day at this Việt Nam time, "06:00". */
  at?: string
  /** Every so many minutes. */
  every?: number
  path: string
  /** Own script in scripts/vps instead of goi-lich.sh. */
  script?: string
  /** Belongs to an AI below (same key as its `schedule`). */
  ai?: boolean
}
export const SCHEDULES: Schedule[] = SCHEDULES_JSON

export type AiWorker = {
  key: string
  name: string
  /** One short sentence: what it does. */
  duty: string
  href: string
  /** Any one of these lets a person see this AI's work. */
  permissions: readonly [string, ...string[]]
  /** Products it works for; empty = all. */
  products: readonly ProductArea[]
  /** Key in schedules.json; null = runs only when a person starts it. */
  schedule: string | null
  /** Heading of its items in "Chờ người duyệt". */
  waitingLabel: string
  /** Its own monthly cap on the server. */
  cap: { env: string; defaultUsd: number }
  /** Where a person turns its automatic run off; null = nothing runs by itself. */
  offSwitchHref: string | null
}

export const AI_WORKERS = [
  {
    key: 'ai-import',
    name: 'Nhập bằng AI',
    duty: 'Đọc file nhà cung cấp thành bản nháp sản phẩm',
    href: '/admin/nhap-ai',
    permissions: ['ai_import.run', 'ai_import.approve'],
    products: ['group_tour', 'hotel'],
    schedule: null,
    waitingLabel: 'File AI đã đọc',
    cap: { env: 'AI_IMPORT_MONTHLY_BUDGET_USD', defaultUsd: 20 },
    offSwitchHref: null,
  },
  {
    key: 'ai-marketing',
    name: 'Trợ lý truyền thông',
    duty: 'Tìm tin theo chủ đề, viết bài nháp và bài mạng xã hội',
    href: '/admin/ai-hub/truyen-thong',
    permissions: ['ai_marketing.run', 'ai_marketing.manage'],
    products: [],
    schedule: 'tro-ly-truyen-thong',
    waitingLabel: 'Bài AI viết nháp',
    cap: { env: 'AI_MARKETING_MONTHLY_BUDGET_USD', defaultUsd: 15 },
    offSwitchHref: '/admin/noi-dung/tro-ly-truyen-thong',
  },
] as const satisfies readonly AiWorker[]

export type AiWorkerKey = (typeof AI_WORKERS)[number]['key']

/** Anyone who may see at least one AI may open the control room. */
export const AI_HUB_PERMISSIONS: string[] = [...new Set(AI_WORKERS.flatMap((w) => [...w.permissions]))]

export const aiWorker = (key: AiWorkerKey): AiWorker => AI_WORKERS.find((w) => w.key === key)!

const positive = (value: string | undefined, fallback: number) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback)

export const workerCapUsd = (w: Pick<AiWorker, 'cap'>, env: Record<string, string | undefined> = process.env) => positive(env[w.cap.env], w.cap.defaultUsd)

/** The limit set in the Claude Console, shared by every AI (owner 21/12/2026: 30 USD a month). */
export const sharedAiLimitUsd = (env: Record<string, string | undefined> = process.env) => positive(env.AI_SHARED_MONTHLY_LIMIT_USD, 30)
