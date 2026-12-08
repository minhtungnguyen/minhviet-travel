import { writeFileSync } from 'node:fs'
import { buildGtmContainer } from '../../lib/analytics/gtm-container'

writeFileSync('docs/analytics/gtm-mv-events.json', `${JSON.stringify(buildGtmContainer(), null, 2)}\n`)
console.log('docs/analytics/gtm-mv-events.json written')
