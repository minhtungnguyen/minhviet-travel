import { z } from 'zod'

/**
 * What Claude returns when it reads a school programme (format
 * minhviet.student-tours.v1, owner 30/12/2026). Same idea as
 * lib/ai-import/custom-tours/ai-schema.ts: every key present, facts with the
 * sentence they came from, school / teachers / partners / dates in INTERNAL
 * fields so code can check that none slipped into the public text. No price.
 */

const t = z.string().nullable()

export const aiStudentProgramSchema = z.object({
  title: z.string(),
  subtitle: t,
  /** Mã cấp học. */
  level: z.string(),
  grades: z.string(),
  gradesQuote: t,
  days: z.number(),
  nights: z.number().nullable(),
  durationQuote: t,
  route: z.string(),
  tone: z.string(),
  tags: z.array(z.object({ label: z.string(), tone: z.string() })),
  summary: z.string(),
  goals: z.array(z.string()),
  goalsQuote: t,
  highlights: z.array(z.string()),
  schedule: z.array(z.object({ day: z.number(), time: t, title: z.string(), description: t })),
  services: z.array(z.string()),
  /** Internal, never on the web. */
  schoolName: t,
  schoolMentions: z.array(z.string()),
  teacherNames: z.array(z.string()),
  travelDates: t,
  partnerNames: z.array(z.string()),
  priceTablesFound: z.boolean(),
  uncertainties: z.array(z.string()),
})
export type AiStudentProgram = z.infer<typeof aiStudentProgramSchema>

export const STUDENT_IMPORT_FORMAT = 'minhviet.student-tours.v1'

export const aiStudentExtractionSchema = z.object({
  format: z.literal(STUDENT_IMPORT_FORMAT).optional(),
  programs: z.array(aiStudentProgramSchema),
  fileNote: t,
})
export type AiStudentExtraction = z.infer<typeof aiStudentExtractionSchema>
