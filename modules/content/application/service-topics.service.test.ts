import { describe, expect, it, vi } from 'vitest'
import type { ActorContext } from '@/shared/auth/guards'
import { ContentService } from '@/modules/content/application/content.service'
import type { ContentRepository } from '@/modules/content/infrastructure/content.repository'
import type { ServiceTopicRepository } from '@/modules/content/infrastructure/service-topic.repository'
import type { ContentArticle } from '@/modules/content/domain/types'
import type { ServiceTopic } from '@/modules/content/domain/service-topics'

const WEBSITE = '00000000-0000-4000-8000-000000000003'
const EDITOR = ['content.article.read', 'content.article.update']
const PUBLISHER = [...EDITOR, 'content.article.publish']

const actor = (permissions: string[]): ActorContext => ({
  userId: 'user-1',
  organizationId: 'org-1',
  roles: [],
  permissions: new Set(permissions),
  websiteIds: [],
  accountStatus: 'ACTIVE',
})

const TOPICS: ServiceTopic[] = [
  { id: 't-flight', key: 've-may-bay', name: 'Vé máy bay', description: null, status: 'ACTIVE', position: 1 },
  { id: 't-park', key: 've-vui-choi', name: 'Vé vui chơi', description: null, status: 'ACTIVE', position: 2 },
  { id: 't-old', key: 'cu', name: 'Cũ', description: null, status: 'INACTIVE', position: 3 },
]

function setup(status: ContentArticle['status'], linked: string[] = [], expiresAt: string | null = null, schema = true) {
  const art = { id: 'a-1', websiteId: WEBSITE, status } as ContentArticle
  const repository = { findArticleById: async () => art } as unknown as ContentRepository
  const state = { linked: [...linked], expiresAt }
  const topics = {
    getArticleServing: async () => (schema ? { topicIds: [...state.linked], expiresAt: state.expiresAt } : null),
    listTopics: async () => (schema ? TOPICS : null),
    linkTopics: vi.fn(async (_id: string, ids: string[]) => void state.linked.push(...ids)),
    unlinkTopics: vi.fn(async (_id: string, ids: string[]) => void (state.linked = state.linked.filter((t) => !ids.includes(t)))),
    setExpiresAt: vi.fn(async (_id: string, value: string | null) => void (state.expiresAt = value)),
  } as unknown as ServiceTopicRepository & Record<'linkTopics' | 'unlinkTopics' | 'setExpiresAt', ReturnType<typeof vi.fn>>
  const audit = vi.fn(async () => undefined)
  return { service: new ContentService(repository, async () => 'org-1', audit, topics), topics, audit, state }
}

describe('ContentService.updateArticleServing', () => {
  it('links several topics to a draft and audits once', async () => {
    const { service, state, audit } = setup('DRAFT')
    const result = await service.updateArticleServing(actor(EDITOR), 'a-1', { serviceTopicIds: ['t-flight', 't-park'] }, 'r')
    expect(result.status).toBe('saved')
    expect(state.linked).toEqual(['t-flight', 't-park'])
    expect(audit).toHaveBeenCalledTimes(1)
  })

  it('saving the same selection twice changes nothing (no duplicate links, no audit)', async () => {
    const { service, topics, audit } = setup('DRAFT', ['t-flight'])
    const result = await service.updateArticleServing(actor(EDITOR), 'a-1', { serviceTopicIds: ['t-flight'], expiresAt: null }, 'r')
    expect(result.status).toBe('unchanged')
    expect(topics.linkTopics).not.toHaveBeenCalled()
    expect(audit).not.toHaveBeenCalled()
  })

  it('rejects a hidden topic that was not linked before', async () => {
    const { service } = setup('DRAFT')
    await expect(service.updateArticleServing(actor(EDITOR), 'a-1', { serviceTopicIds: ['t-old'] }, 'r')).rejects.toThrow(/hidden/)
  })

  it('needs publish permission to change a live article', async () => {
    const { service } = setup('PUBLISHED')
    await expect(service.updateArticleServing(actor(EDITOR), 'a-1', { serviceTopicIds: ['t-flight'] }, 'r')).rejects.toThrow(/publish/)
    const ok = await setup('PUBLISHED').service.updateArticleServing(actor(PUBLISHER), 'a-1', { serviceTopicIds: ['t-flight'] }, 'r')
    expect(ok.status).toBe('saved')
  })

  it('needs content.article.update at all', async () => {
    const { service } = setup('DRAFT')
    await expect(service.updateArticleServing(actor(['content.article.read']), 'a-1', { serviceTopicIds: [] }, 'r')).rejects.toThrow()
  })

  it('sets and clears "Hiển thị đến"', async () => {
    const { service, state } = setup('DRAFT')
    await service.updateArticleServing(actor(EDITOR), 'a-1', { expiresAt: '2026-12-31T16:59:00.000Z' }, 'r')
    expect(state.expiresAt).toBe('2026-12-31T16:59:00.000Z')
    await service.updateArticleServing(actor(EDITOR), 'a-1', { expiresAt: null }, 'r')
    expect(state.expiresAt).toBeNull()
  })

  it('before migration 0047: empty input is fine, a real change is refused', async () => {
    const { service } = setup('DRAFT', [], null, false)
    expect((await service.updateArticleServing(actor(EDITOR), 'a-1', { serviceTopicIds: [], expiresAt: null }, 'r')).status).toBe('unavailable')
    await expect(service.updateArticleServing(actor(EDITOR), 'a-1', { serviceTopicIds: ['t-flight'] }, 'r')).rejects.toThrow(/0047/)
  })
})
