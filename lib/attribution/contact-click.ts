import { z } from 'zod'
import { ATTRIBUTION_CHANNELS } from '@/lib/attribution/attribution'

/** Which contact button was pressed. Kept in sync with the check in database/migrations/0027_lead_attribution.sql. */
export const CONTACT_CLICK_CHANNELS = ['zalo', 'phone', 'messenger', 'map', 'contact_form'] as const
export type ContactClickChannel = (typeof CONTACT_CLICK_CHANNELS)[number]

export const contactClickSchema = z
  .object({
    channel: z.enum(CONTACT_CLICK_CHANNELS),
    pagePath: z.string().min(1).max(500).startsWith('/'),
    pageTitle: z.string().max(200).optional(),
    firstChannel: z.enum(ATTRIBUTION_CHANNELS).optional(),
    lastChannel: z.enum(ATTRIBUTION_CHANNELS).optional(),
    sessionId: z.string().max(100).optional(),
    /** Last touch, same meaning as on a lead (utm_*); content is the post code for Share Kit links. */
    source: z.string().max(200).optional(),
    medium: z.string().max(200).optional(),
    campaign: z.string().max(200).optional(),
    content: z.string().max(200).optional(),
  })
  .strict()
export type ContactClick = z.infer<typeof contactClickSchema>

export const CONTACT_CLICK_ENDPOINT = '/api/v1/public/contact-clicks'
