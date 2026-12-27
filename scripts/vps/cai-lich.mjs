#!/usr/bin/env node
// Builds the crontab of user minhviet from lib/ai-hub/schedules.json, the one
// list of scheduled jobs (AI Hub › Tổng quan shows the same list).
//   crontab -l | node cai-lich.mjs <lib/ai-hub/schedules.json> <current> | crontab -
// Owns only the lines ending in "# mv:<key>": those follow the list (added,
// changed, removed). Every other line stays exactly as it is.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const TAG = / # mv:[a-z0-9-]+$/

/** "phút giờ" on this server's clock for a Việt Nam time such as "06:00". */
function serverTime(vn, serverOffsetMinutes) {
  const [h, m] = vn.split(':').map(Number)
  const t = (((h * 60 + m - 420 + serverOffsetMinutes) % 1440) + 1440) % 1440
  return `${t % 60} ${Math.floor(t / 60)}`
}

/**
 * @param {string} crontab
 * @param {{ key: string, at?: string, every?: number, path: string, script?: string }[]} schedules
 * @param {string} current
 * @param {number} [serverOffsetMinutes]
 */
export function buildCrontab(crontab, schedules, current, serverOffsetMinutes = -new Date().getTimezoneOffset()) {
  const kept = crontab.split('\n').filter((line) => line !== '' && !TAG.test(line))
  const lines = schedules
    // A line set by hand for the same script (combo, before this list existed) keeps doing the job.
    .filter((s) => !s.script || !kept.some((line) => line.includes(s.script)))
    .map((s) => {
      const time = s.at ? `${serverTime(s.at, serverOffsetMinutes)} * * *` : `*/${s.every} * * * *`
      const call = s.script ? s.script : `goi-lich.sh '${s.path}'`
      return `${time} bash ${current}/scripts/vps/${call} 2>&1 | logger -t ${s.key} # mv:${s.key}`
    })
  return [...kept, ...lines].join('\n') + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , file, current] = process.argv
  process.stdout.write(buildCrontab(readFileSync(0, 'utf8'), JSON.parse(readFileSync(file, 'utf8')), current))
}
