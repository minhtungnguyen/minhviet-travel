import { z } from 'zod'

/**
 * What Claude returns when it reads a private-group programme (format
 * minhviet.custom-tours.v1, owner 29/12/2026).
 *
 * Close to a programme of Admin → Tour đoàn thiết kế riêng, but every key is
 * present ("unknown" = null / []), lists are plain strings (code maps them) and
 * facts carry the sentence they came from. Names of customers and partners,
 * travel dates and flight numbers come back in their own INTERNAL fields, so
 * code can check that none of them slipped into the public text. No price.
 */

const t = z.string().nullable()

export const aiProgramSchema = z.object({
  title: z.string(),
  subtitle: t,
  route: z.string(),
  days: z.number(),
  nights: z.number().nullable(),
  durationQuote: t,
  region: z.string(),
  audiences: z.array(z.string()),
  themes: z.array(z.string()),
  departFrom: t,
  transport: t,
  stay: t,
  groupSize: t,
  groupSizeQuote: t,
  summary: z.string(),
  highlights: z.array(z.object({ title: z.string(), text: z.string() })),
  itinerary: z.array(
    z.object({
      title: z.string(),
      meals: t,
      dayQuote: t,
      steps: z.array(
        z.object({
          time: t,
          text: z.string(),
          /** Two or more ways to spend THIS part of the day; [] otherwise. */
          choices: z.array(z.object({ title: z.string(), text: t })),
          choicesQuote: t,
        }),
      ),
    }),
  ),
  /** Packages covering the whole programme, not one part of a day. */
  options: z.array(z.object({ title: z.string(), items: z.array(z.string()) })),
  includes: z.array(z.string()),
  excludes: z.array(z.string()),
  notes: z.array(z.string()),
  /** Internal, never on the web. */
  clientName: t,
  clientMentions: z.array(z.string()),
  travelDates: t,
  partnerNames: z.array(z.string()),
  flightNumbers: z.array(z.string()),
  priceTablesFound: z.boolean(),
  uncertainties: z.array(z.string()),
})
export type AiProgram = z.infer<typeof aiProgramSchema>

export const PROGRAM_IMPORT_FORMAT = 'minhviet.custom-tours.v1'

export const aiProgramExtractionSchema = z.object({
  format: z.literal(PROGRAM_IMPORT_FORMAT).optional(),
  programs: z.array(aiProgramSchema),
  fileNote: t,
})
export type AiProgramExtraction = z.infer<typeof aiProgramExtractionSchema>
