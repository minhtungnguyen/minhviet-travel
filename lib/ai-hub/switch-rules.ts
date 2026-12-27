/**
 * AI switches (migration 0059), pure rules. Like the fuse box of a house: one
 * main breaker ('all') and one switch per room. A room is lit only when both
 * are on; switching the main breaker back on leaves each room as it was.
 */
export const ALL_AI = 'all'

export type AiSwitch = { key: string; on: boolean; reason: string; updatedAt: string }

export type AiSwitchBoard = {
  /** false = migration 0059 is not applied yet: everything counts as on. */
  ready: boolean
  switches: AiSwitch[]
}

export const switchOf = (board: AiSwitchBoard, key: string) => board.switches.find((s) => s.key === key) ?? null

export const allStopped = (board: AiSwitchBoard) => switchOf(board, ALL_AI)?.on === false

/** Why this AI may not run now, in words for staff; null = it may. */
export function stoppedReason(board: AiSwitchBoard, key: string): string | null {
  const off = [switchOf(board, ALL_AI), switchOf(board, key)].find((s) => s?.on === false)
  if (!off) return null
  const what = off.key === ALL_AI ? 'Tất cả AI đang được tạm dừng' : 'AI này đang tắt'
  return `${what}${off.reason ? ` (${off.reason})` : ''}. Người có quyền bật lại ở AI Hub → Tổng quan.`
}
