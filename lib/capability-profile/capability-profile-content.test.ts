import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { capabilityProfileContentSchema, capabilityProfileContentSeed } from '@/lib/capability-profile/capability-profile-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const seed = capabilityProfileContentSeed

function imageSrcs(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => imageSrcs(v, out))
  else if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    if (typeof obj.src === 'string' && typeof obj.alt === 'string') out.push(obj.src)
    Object.values(obj).forEach((v) => imageSrcs(v, out))
  }
  return out
}

describe('Hồ sơ năng lực content', () => {
  it('seed passes its own schema and is registered in Admin → Nội dung trang', () => {
    expect(capabilityProfileContentSchema.safeParse(seed).success).toBe(true)
    expect(CMS_PAGES['ho-so-nang-luc'].path).toBe('/ho-so-nang-luc')
  })

  it('every seed image exists in public/', () => {
    const srcs = imageSrcs(seed)
    expect(srcs.length).toBeGreaterThan(20)
    for (const src of srcs) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true)
  })

  it('carries no personal or sensitive data and no "N năm" count', () => {
    const all = JSON.stringify(seed)
    expect(all).not.toMatch(/0906|CCCD|CMND|ngày sinh|số tài khoản|doanh thu/i)
    expect(all).not.toMatch(/\d+\+?\s*năm/i)
  })

  it('client logo board stays hidden until names are cleared for public use', () => {
    expect(seed.clients.showLogos).toBe(false)
  })
})
