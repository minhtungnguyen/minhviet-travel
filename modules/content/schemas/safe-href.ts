import { z } from 'zod'

/** Internal path, https URL, tel: or mailto:. Rejects javascript:, data: … */
export const safeHrefSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value) || /^tel:\+?[0-9 ]+$/i.test(value) || /^mailto:[^\s@]+@[^\s@]+$/i.test(value) || /^#[a-z0-9-]+$/i.test(value),
    'Link must be an internal path, https URL, tel: or mailto:',
  )
