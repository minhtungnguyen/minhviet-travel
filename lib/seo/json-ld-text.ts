/**
 * Text for a `<script type="application/ld+json">` tag.
 *
 * JSON.stringify alone is not safe inside HTML: a `</script>` typed in any
 * CMS field (tour name, FAQ answer, article title) would close the tag and
 * the rest would run as page code. Escaping "<" keeps the JSON identical for
 * Google and harmless for the browser. Every JSON-LD tag must use this
 * (json-ld-text.test.ts checks the source).
 */
export function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
