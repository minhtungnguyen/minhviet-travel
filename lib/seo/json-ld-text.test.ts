import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { jsonLdText } from '@/lib/seo/json-ld-text'

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => join(dir, file))
}

describe('jsonLdText', () => {
  it('cannot close the script tag, and Google still reads the same data', () => {
    const data = { name: 'Tour </script><script>alert(1)</script> Hạ Long & "Cát Bà"' }
    const text = jsonLdText(data)
    expect(text).not.toContain('<')
    expect(JSON.parse(text)).toEqual(data)
  })

  it('is used by every JSON-LD tag on the site', () => {
    let tags = 0
    const unsafe: string[] = []
    for (const file of ['app', 'components', 'sections', 'modules'].flatMap(tsxFiles)) {
      for (const after of readFileSync(file, 'utf8').split('type="application/ld+json"').slice(1)) {
        tags += 1
        if (!/^\s*dangerouslySetInnerHTML=\{\{ __html: jsonLdText\(/.test(after)) unsafe.push(file)
      }
    }
    expect(tags).toBeGreaterThan(20)
    expect(unsafe).toEqual([])
  })
})
