import { describe, expect, it } from 'vitest'
import { buildRoleOptions, canGrantRole, canManagePerson, describeAccess, PERMISSION_META, publishTargets } from '@/lib/admin/permission-catalog'

const PROD_KEYS = `ai_import.approve ai_import.run attraction_ticket.booking.cancel attraction_ticket.booking.read attraction_ticket.category.write attraction_ticket.content.publish attraction_ticket.product.write attraction_ticket.sync.read attraction_ticket.sync.trigger attraction_ticket.venue.write audit.read campaign.send cms.announcement.update cms.banner.manage cms.banner.read cms.faq.update cms.navigation.update cms.page.create cms.page.delete cms.page.publish cms.page.read cms.page.update cms.partner.manage cms.partner.read cms.template.manage comment.moderate comment.read content.article.create content.article.delete content.article.publish content.article.read content.article.review content.article.update content.author.manage content.taxonomy.manage customer.export finance.cost.read finance.cost.update forms.definition.manage forms.submission.assign forms.submission.read group_tour.manage group_tour.publish group_tour.read integration.manage master_data.destination.update master_data.manage media.asset.read media.asset.upload quote.discount.approve role.manage sales.deal_value.manage seo.metadata.update seo.redirect.update settings.brand.update settings.definition.manage settings.organization.update settings.website.read settings.website.update share_kit.approve share_kit.create showroom.manage showroom.publish showroom.read user.manage`.split(' ')

const actor = (roles: string[], perms: string[]) => ({ roles, permissions: new Set(perms) })

describe('permission catalog', () => {
  it('has a Vietnamese label for every permission on production (13/12/2026)', () => {
    expect(PROD_KEYS).toHaveLength(65)
    expect(PROD_KEYS.filter((k) => !PERMISSION_META[k])).toEqual([])
  })

  it('labels the permissions of seed 0052 (nhà cung cấp, giá vốn tour ghép)', () => {
    const keys = ['supplier.read', 'supplier.manage', 'group_tour.cost.read', 'group_tour.cost.update']
    expect(keys.filter((k) => !PERMISSION_META[k]?.sensitive)).toEqual([])
  })

  it('labels the permissions of seed 0054 (hồ sơ nhà cung cấp, giá TA)', () => {
    expect(['supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage'].filter((k) => !PERMISSION_META[k])).toEqual([])
    expect(PERMISSION_META['supplier.rates.read'].sensitive).toBe(true)
  })

  it('labels the permissions of seed 0051 (AI Import R2) as sensitive', () => {
    const keys = ['ai_import.accept_incomplete', 'ai_import.self_approve']
    expect(keys.filter((k) => !PERMISSION_META[k]?.sensitive)).toEqual([])
  })

  it('splits allowed / denied per area and keeps unknown keys under Khác', () => {
    const groups = describeAccess(['content.article.create', 'content.article.publish', 'x.new'], ['content.article.create'])
    const content = groups.find((g) => g.area === 'content')!
    expect(content.allowed.map((l) => l.key)).toEqual(['content.article.create'])
    expect(content.denied.map((l) => l.key)).toEqual(['content.article.publish'])
    expect(content.denied[0].sensitive).toBe(true)
    expect(groups.find((g) => g.area === 'other')!.denied[0].label).toBe('x.new')
  })

  it('lists publish targets', () => {
    expect(publishTargets(['group_tour.publish', 'group_tour.manage', 'showroom.publish'])).toEqual(['du thuyền/khách sạn', 'tour ghép'])
  })
})

describe('canGrantRole (mirror of auth_can_grant_role)', () => {
  it('lets SUPER_ADMIN grant anything', () => {
    expect(canGrantRole({ key: 'SUPER_ADMIN' }, ['role.manage'], actor(['SUPER_ADMIN'], []))).toBe(true)
  })
  it('never lets others grant SUPER_ADMIN', () => {
    expect(canGrantRole({ key: 'SUPER_ADMIN' }, [], actor(['ADMIN'], PROD_KEYS))).toBe(false)
  })
  it('only grants roles whose permissions the admin holds', () => {
    const admin = actor(['ADMIN'], ['user.manage', 'content.article.read', 'content.article.create'])
    expect(canGrantRole({ key: 'CONTENT_WRITER' }, ['content.article.read', 'content.article.create'], admin)).toBe(true)
    expect(canGrantRole({ key: 'CEO' }, ['content.article.read', 'finance.cost.read'], admin)).toBe(false)
  })
  it('marks roles in picker options and puts SUPER_ADMIN last', () => {
    const opts = buildRoleOptions(
      [
        { id: '1', key: 'SUPER_ADMIN', name: 'Quản trị hệ thống', description: null, permissionKeys: ['role.manage'] },
        { id: '2', key: 'PRODUCT', name: 'Sản phẩm', description: null, permissionKeys: ['group_tour.publish'] },
      ],
      actor(['ADMIN'], ['group_tour.publish']),
    )
    expect(opts.map((o) => [o.key, o.grantable, o.publishes])).toEqual([
      ['PRODUCT', true, ['tour ghép']],
      ['SUPER_ADMIN', false, []],
    ])
  })
})

describe('canManagePerson (risk R4: ADMIN must not lock the CEO)', () => {
  const admin = actor(['ADMIN'], ['user.manage', 'content.article.read'])
  it('blocks a target with permissions the admin lacks', () => {
    expect(canManagePerson({ roles: ['CEO'], permissionKeys: ['finance.cost.read'] }, admin)).toBe(false)
  })
  it('blocks a SUPER_ADMIN target for non super admins', () => {
    expect(canManagePerson({ roles: ['SUPER_ADMIN'], permissionKeys: [] }, admin)).toBe(false)
  })
  it('allows a weaker target', () => {
    expect(canManagePerson({ roles: ['CONTENT_WRITER'], permissionKeys: ['content.article.read'] }, admin)).toBe(true)
  })
  it('allows SUPER_ADMIN on anyone', () => {
    expect(canManagePerson({ roles: ['SUPER_ADMIN'], permissionKeys: ['role.manage'] }, actor(['SUPER_ADMIN'], []))).toBe(true)
  })
})
