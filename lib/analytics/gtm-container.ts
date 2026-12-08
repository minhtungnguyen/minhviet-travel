import { ALL_PARAM_KEYS, GA4_EVENTS } from '@/lib/analytics/events'

/**
 * The GTM import file (docs/analytics/gtm-mv-events.json) is generated
 * from the same lists the site uses, so a new event or parameter cannot be
 * forgotten on the GTM side: lib/analytics/gtm-container.test.ts fails
 * until the file is regenerated (`npx tsx scripts/analytics/build-gtm-container.ts`).
 *
 * What it adds to the container (merge, never overwrite):
 * - 1 trigger "MV - Sự kiện web": Custom Event matching the event names;
 * - 1 Data Layer Variable per parameter ("DLV - <name>");
 * - 1 GA4 Event tag "GA4 - Sự kiện web MV": event name = {{Event}},
 *   parameters = those variables, ecommerce data from dataLayer (view_item).
 */
export const GA4_MEASUREMENT_ID = 'G-ZYVMGSWS45'
export const GTM_PUBLIC_ID = 'GTM-M7492RF5'

const ids = { accountId: '0', containerId: '0' }
const tpl = (key: string, value: string) => ({ type: 'TEMPLATE', key, value })

export function gtmEventRegex(): string {
  return `^(${GA4_EVENTS.join('|')})$`
}

export function buildGtmContainer() {
  const variables = ALL_PARAM_KEYS.map((key, i) => ({
    ...ids,
    variableId: String(i + 1),
    name: `DLV - ${key}`,
    type: 'v',
    parameter: [{ type: 'INTEGER', key: 'dataLayerVersion', value: '2' }, { type: 'BOOLEAN', key: 'setDefaultValue', value: 'false' }, tpl('name', key)],
  }))
  return {
    exportFormatVersion: 2,
    exportTime: '2026-12-08 00:00:00',
    containerVersion: {
      path: 'accounts/0/containers/0/versions/0',
      ...ids,
      containerVersionId: '0',
      container: { path: 'accounts/0/containers/0', ...ids, name: 'Minh Viet Travel', publicId: GTM_PUBLIC_ID, usageContext: ['WEB'] },
      builtInVariable: [{ ...ids, type: 'EVENT', name: 'Event' }],
      variable: variables,
      trigger: [
        {
          ...ids,
          triggerId: '1',
          name: 'MV - Sự kiện web',
          type: 'CUSTOM_EVENT',
          customEventFilter: [{ type: 'MATCH_REGEX', parameter: [tpl('arg0', '{{_event}}'), tpl('arg1', gtmEventRegex())] }],
        },
      ],
      tag: [
        {
          ...ids,
          tagId: '1',
          name: 'GA4 - Sự kiện web MV',
          type: 'gaawe',
          parameter: [
            { type: 'BOOLEAN', key: 'sendEcommerceData', value: 'true' },
            tpl('getEcommerceDataFrom', 'dataLayer'),
            tpl('eventName', '{{Event}}'),
            tpl('measurementIdOverride', GA4_MEASUREMENT_ID),
            {
              type: 'LIST',
              key: 'eventSettingsTable',
              list: ALL_PARAM_KEYS.map((key) => ({ type: 'MAP', map: [tpl('parameter', key), tpl('parameterValue', `{{DLV - ${key}}}`)] })),
            },
          ],
          firingTriggerId: ['1'],
          tagFiringOption: 'ONCE_PER_EVENT',
        },
      ],
    },
  }
}
