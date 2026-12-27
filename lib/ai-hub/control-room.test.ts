import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { coreProductCards, dailyPunctuality, foldTeam, intervalPunctuality, recentFailures, recentLog, teamRows, waitingGroups, type WorkerInput, type WorkerRun } from '@/lib/ai-hub/control-room'
import { AI_WORKERS, SCHEDULES, sharedAiLimitUsd, workerCapUsd, type AiWorker, type Schedule } from '@/lib/ai-hub/registry'
import { buildCrontab } from '@/scripts/vps/cai-lich.mjs'

const now = new Date('2026-12-22T05:00:00Z') // 12:00 VN

const run = (over: Partial<WorkerRun> = {}): WorkerRun => ({ id: 'r', product: 'flight', state: 'waiting', auto: true, createdAt: '2026-12-21T23:00:20Z', finishedAt: '', costUsd: 0.1, title: 'Bài', log: 'Soạn xong: Bài', href: '/admin/tin-tuc/r', ...over })
const worker = (over: Partial<AiWorker> = {}): AiWorker => ({ key: 'w', name: 'AI', duty: '', href: '/admin/w', permissions: ['x'], products: [], schedule: 's', waitingLabel: 'Chờ', cap: { env: 'X_CAP', defaultUsd: 10 }, offSwitchHref: null, ...over })
const input = (w: Partial<AiWorker>, runs: WorkerRun[], spentUsd = 1, autoRun = true): WorkerInput => ({ worker: worker(w), report: { runs, autoRun }, spend: { spentUsd, capUsd: 10 } })
const six: Schedule = { key: 's', name: '', detail: '', at: '06:00', path: '/api/cron/x' }

describe('schedule punctuality (Việt Nam time)', () => {
  it('flags the GitHub delay seen on 22/12: 06:00 run at 10:36', () => {
    expect(dailyPunctuality(['2026-12-22T03:36:00Z'], '06:00', now)).toEqual({ tone: 'bad', label: 'Trễ 4 giờ 36 phút', late: true })
  })

  it('is on time when the first run was, whatever a second trigger adds later', () => {
    expect(dailyPunctuality(['2026-12-22T03:36:00Z', '2026-12-21T23:00:20Z'], '06:00', now).label).toBe('Đúng giờ')
  })

  it('reports a missed slot, but not before its grace is over', () => {
    expect(dailyPunctuality(['2026-12-20T23:00:10Z'], '06:00', now).late).toBe(true)
    expect(dailyPunctuality(['2026-12-20T23:00:10Z'], '06:00', new Date('2026-12-21T23:10:00Z')).label).toBe('Đúng giờ')
  })

  it("judges yesterday's slot while today's has not come", () => {
    expect(dailyPunctuality(['2026-12-20T23:01:00Z'], '06:00', new Date('2026-12-21T20:00:00Z')).label).toBe('Đúng giờ')
  })

  it('says unknown rather than late without any record', () => {
    expect(dailyPunctuality([], '01:30', now).tone).toBe('none')
    expect(intervalPunctuality(null, 15, now).tone).toBe('none')
  })

  it('allows two missed turns of a 15-minute job', () => {
    expect(intervalPunctuality('2026-12-22T04:20:00Z', 15, now).late).toBe(false)
    expect(intervalPunctuality('2026-12-22T03:00:00Z', 15, now).label).toBe('Đã 2 giờ chưa chạy')
  })
})

describe('team table', () => {
  it('keeps an AI grey when it is off or had nothing to do', () => {
    const old = [run({ createdAt: '2026-12-20T23:00:00Z' })]
    expect(teamRows([input({}, old, 1, false)], [six], now)[0].state.label).toBe('Đang tắt chạy tự động')
    expect(teamRows([input({}, old)], [six], now)[0]).toMatchObject({ attention: false, state: { tone: 'none', late: false } })
    expect(teamRows([input({}, [run({ createdAt: '2026-12-22T03:36:00Z' })])], [six], now)[0].attention).toBe(true)
  })

  it('says so when an AI is switched off, and does not call it late', () => {
    const late = [run({ createdAt: '2026-12-22T03:36:00Z' })]
    expect(teamRows([{ ...input({}, late), off: true }], [six], now)[0]).toMatchObject({ attention: false, state: { label: 'Đang tắt', late: false } })
  })

  it('leaves out an AI the person may not see', () => {
    expect(teamRows([{ worker: worker(), report: null, spend: { spentUsd: 1, capUsd: 10 } }], [six], now)).toEqual([])
  })

  it('stays readable with 20 AIs: the ones in trouble lead, the quiet ones fold', () => {
    const twenty = Array.from({ length: 20 }, (_, i) =>
      input({ key: `ai-${i}`, name: `AI ${i}` }, [run({ id: `${i}`, state: i === 17 ? 'failed' : 'closed', createdAt: i === 12 ? '2026-12-22T03:36:00Z' : '2026-12-21T23:00:20Z' })], i === 19 ? 9 : 1),
    )
    const rows = teamRows(twenty, [six], now)
    expect(rows.slice(0, 3).map((r) => r.key).sort()).toEqual(['ai-12', 'ai-17', 'ai-19'])
    const { shown, folded } = foldTeam(rows)
    expect([shown.length, folded.length]).toEqual([8, 12])
    expect(folded.some((r) => r.attention)).toBe(false)
  })

  it('never folds away an AI in trouble, however many there are', () => {
    const rows = teamRows(Array.from({ length: 12 }, (_, i) => input({ key: `${i}` }, [run({ state: i < 10 ? 'failed' : 'closed' })])), [six], now)
    expect(foldTeam(rows).shown).toHaveLength(10)
  })

  it('forgets failures after 7 days', () => {
    expect(recentFailures([run({ state: 'failed' }), run({ state: 'failed', createdAt: '2026-12-01T00:00:00Z' })], now)).toHaveLength(1)
  })
})

describe('products, waiting list and log', () => {
  it('gives each product a line per AI working for it', () => {
    const cards = coreProductCards(
      [
        input({ key: 'import', products: ['group_tour', 'hotel'] }, [run({ id: 'h', product: 'hotel', state: 'published', createdAt: '2026-12-02T00:00:00Z' }), run({ id: 'old', product: 'hotel', state: 'published', createdAt: '2026-11-02T00:00:00Z' })]),
        input({ key: 'writer' }, [run({ id: 'a1', href: '/admin/tin-tuc/a1' })]),
      ],
      now,
    )
    expect(cards.map((c) => c.workers.length)).toEqual([2, 1, 2, 1])
    expect(cards[1]).toMatchObject({ workers: [{ key: 'writer', waiting: 1 }], action: { label: 'Duyệt 1 việc', href: '/admin/tin-tuc/a1' } })
    expect(cards[2].workers[0].published).toBe(1)
    expect(cards[3].action.href).toBe('/admin/tour-doan')
  })

  it('keeps a product card short: busiest AIs first, the rest counted', () => {
    const five = Array.from({ length: 5 }, (_, i) => input({ key: `${i}` }, [run({ state: i === 4 ? 'waiting' : 'closed' })]))
    const flight = coreProductCards(five, now)[1]
    expect([flight.workers.length, flight.workers[0].key, flight.more]).toEqual([3, '4', 2])
  })

  it('groups waiting work by AI and skips the empty ones', () => {
    expect(waitingGroups([input({ key: 'a' }, [run()]), input({ key: 'b' }, [run({ state: 'closed' })])]).map((g) => g.key)).toEqual(['a'])
  })

  it('merges every AI in one log, newest first', () => {
    const log = recentLog([input({ key: 'a' }, [run({ createdAt: '2026-12-22T02:00:00Z' })]), input({ key: 'b' }, [run({ state: 'failed', createdAt: '2026-12-22T03:00:00Z' }), run({ id: 'q', log: '' })])])
    expect(log.map((l) => l.bad)).toEqual([true, false])
  })
})

describe('danh bạ AI', () => {
  it('has unique keys and schedules that exist', () => {
    expect(new Set(AI_WORKERS.map((w) => w.key)).size).toBe(AI_WORKERS.length)
    expect(new Set(SCHEDULES.map((s) => s.key)).size).toBe(SCHEDULES.length)
    const used = AI_WORKERS.flatMap((w) => (w.schedule ? [w.schedule as string] : []))
    expect([...used].sort()).toEqual(SCHEDULES.filter((s) => s.ai).map((s) => s.key).sort())
  })

  it('every schedule has one kind of time and calls a route that exists', () => {
    for (const s of SCHEDULES) {
      expect(Boolean(s.at) !== Boolean(s.every), s.key).toBe(true)
      if (s.at) expect(s.at).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/)
      expect(existsSync(`app${s.path.split('?')[0]}/route.ts`), s.path).toBe(true)
      expect(s.path).toMatch(/^\/api\/cron\/[a-z0-9?=&-]+$/)
    }
  })

  it('no two AIs start within 15 minutes of each other (small server, shared Claude rate)', () => {
    const starts = SCHEDULES.filter((s) => s.ai && s.at).map((s) => Number(s.at!.slice(0, 2)) * 60 + Number(s.at!.slice(3))).sort((a, b) => a - b)
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(15)
  })

  it('reads caps from the server, with a default', () => {
    expect(workerCapUsd(worker(), {})).toBe(10)
    expect(workerCapUsd(worker(), { X_CAP: '25' })).toBe(25)
    expect(sharedAiLimitUsd({})).toBe(30)
    expect(sharedAiLimitUsd({ AI_SHARED_MONTHLY_LIMIT_USD: '45' })).toBe(45)
  })
})

describe('VPS crontab', () => {
  const owner = '30 7 * * * owner-line'
  const combo = '*/15 * * * * bash /c/scripts/vps/doc-gia-combo.sh 2>&1 | logger -t doc-gia-combo'

  it('keeps lines set by hand and does not double the combo job', () => {
    const lines = buildCrontab(`${owner}\n${combo}\n`, SCHEDULES, '/c', 420).trim().split('\n')
    expect(lines.slice(0, 2)).toEqual([owner, combo])
    expect(lines.filter((l) => l.includes('combo'))).toHaveLength(1)
    expect(lines).toHaveLength(5)
    expect(lines.at(-1)).toBe("0 6 * * * bash /c/scripts/vps/goi-lich.sh '/api/cron/tro-ly-truyen-thong' 2>&1 | logger -t tro-ly-truyen-thong # mv:tro-ly-truyen-thong")
  })

  it('is stable, follows a changed time and drops a removed job', () => {
    const first = buildCrontab(owner, SCHEDULES, '/c', 420)
    expect(buildCrontab(first, SCHEDULES, '/c', 420)).toBe(first)
    expect(buildCrontab(first, [{ ...six, key: 'moi', at: '07:15' }], '/c', 420)).toBe(`${owner}\n15 7 * * * bash /c/scripts/vps/goi-lich.sh '/api/cron/x' 2>&1 | logger -t moi # mv:moi\n`)
  })

  it('converts to the clock of a server in another time zone', () => {
    expect(buildCrontab('', [six], '/c', 0)).toMatch(/^0 23 /)
  })
})
