import { z } from 'zod'

/** Shared primitives so every module's Zod schemas stay consistent. */
export const uuidSchema = z.string().uuid()
export const slugSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase, hyphen-separated')
export const localeSchema = z.enum(['vi', 'en', 'zh', 'ko', 'ja'])
/**
 * ISO 8601 timestamp. Offsets are allowed because Postgres/PostgREST returns
 * `timestamptz` as e.g. `2026-11-30T12:34:56.123456+00:00`, and the admin
 * editors send that value back as the optimistic-lock `expectedUpdatedAt`.
 */
export const isoTimestampSchema = z.string().datetime({ offset: true })

export const generalStatusSchema = z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED'])
