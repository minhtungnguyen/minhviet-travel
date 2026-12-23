/**
 * Pure helpers around Claude's plain-JSON answer (no server imports, tested).
 *
 * Why not structured outputs: the tour schema has ~45 nullable fields, far
 * above the API's limit for grammar-constrained output (16 union-type
 * parameters), so the API answered 400 "compiled grammar is too large".
 * Claude now writes the JSON itself and CODE validates it with the same zod
 * schema; the quote / price / supplier checks after that are unchanged.
 */

/** Takes the JSON object out of the answer text (tolerates a ```json fence or a stray sentence). */
export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim()
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  const body = fenced ? fenced[1] : trimmed
  try {
    return JSON.parse(body)
  } catch {
    const start = body.indexOf('{')
    const end = body.lastIndexOf('}')
    if (start < 0 || end <= start) return undefined
    try {
      return JSON.parse(body.slice(start, end + 1))
    } catch {
      return undefined
    }
  }
}

/** "You have reached your specified workspace API usage limits. You will regain access on 2027-01-01 at 00:00 UTC." */
export const isUsageLimit = (message: string) => /reached your specified .{0,40}usage limit|you will regain access on/i.test(message)

/**
 * A 400 from Claude is one of four things. Sorting them by the API's own
 * wording is the only option here: the SDK uses one class (BadRequestError).
 * - "usage_limit": the monthly spend limit set in Claude Console is reached.
 * - "credit_low": the prepaid balance ran out (account problem).
 * - "request_invalid": OUR request was malformed (schema, grammar, parameters):
 *   a software bug, never the staff's file.
 * - "rejected_request": anything else about the content sent.
 */
export function sortBadRequest(message: string): 'usage_limit' | 'credit_low' | 'request_invalid' | 'rejected_request' {
  if (isUsageLimit(message)) return 'usage_limit'
  if (/credit balance|billing|spend limit/i.test(message)) return 'credit_low'
  if (/grammar|json schema|schema is too complex|too complex for compilation|output_config|tool_choice|extra inputs are not permitted/i.test(message)) return 'request_invalid'
  return 'rejected_request'
}
