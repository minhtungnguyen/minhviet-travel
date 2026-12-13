import { describe, expect, it, vi } from 'vitest'
import type { ActorContext } from '@/shared/auth/guards'
import { ContentService } from '@/modules/content/application/content.service'
import type { ArticleWriteRow, ContentRepository } from '@/modules/content/infrastructure/content.repository'
import type { ContentArticle, ContentCategory } from '@/modules/content/domain/types'

const WEBSITE = '00000000-0000-4000-8000-000000000003'
const CATEGORY_ID = '00000000-0000-4000-8000-0000000000c1'

const EDITOR = ['content.article.read', 'content.article.create', 'content.article.update']
const PUBLISHER = [...EDITOR, 'content.article.review', 'content.article.publish', 'content.article.delete']

function actor(permissions: string[], overrides: Partial<ActorContext> = {}): ActorContext {
  return {
    userId: 'user-1',
    organizationId: 'org-1',
    roles: [],
    permissions: new Set(permissions),
    websiteIds: [],
    accountStatus: 'ACTIVE',
    ...overrides,
  }
}

const CATEGORIES: ContentCategory[] = [
  { id: CATEGORY_ID, websiteId: WEBSITE, parentId: null, locale: 'vi', slug: 'visa', name: 'Visa', description: null, position: 1, status: 'ACTIVE' },
]

function article(overrides: Partial<ContentArticle> = {}): ContentArticle {
  return {
    id: 'a-1',
    websiteId: WEBSITE,
    locale: 'vi',
    slug: 'visa-han-quoc',
    primaryCategoryId: CATEGORY_ID,
    authorId: null,
    reviewerId: null,
    status: 'DRAFT',
    title: 'Visa Hàn Quốc',
    excerpt: null,
    body: [],
    featuredMediaId: null,
    coverImagePath: null,
    schemaType: 'Article',
    isFeatured: false,
    readingMinutes: 1,
    scheduledPublishAt: null,
    publishedAt: null,
    contentModifiedAt: null,
    tagIds: [],
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  }
}

/** In-memory fake: only what ContentService calls. */
function makeRepository(seed: ContentArticle[] = []) {
  const articles = new Map(seed.map((a) => [a.id, a]))
  const slugHistory: { oldSlug: string; articleId: string }[] = []
  const revisions: string[] = []
  let counter = 0
  const notUsed = async (): Promise<never> => {
    throw new Error('not used in this test')
  }
  const applyRow = (base: ContentArticle, row: ArticleWriteRow): ContentArticle => ({
    ...base,
    slug: row.slug ?? base.slug,
    title: row.title ?? base.title,
    excerpt: row.excerpt !== undefined ? row.excerpt : base.excerpt,
    body: row.body ?? base.body,
    primaryCategoryId: row.primary_category_id ?? base.primaryCategoryId,
    publishedAt: row.published_at !== undefined ? row.published_at : base.publishedAt,
    updatedAt: new Date(Date.parse(base.updatedAt) + 1000).toISOString(),
  })
  const repository: ContentRepository = {
    listArticles: notUsed,
    findArticleById: async (id) => articles.get(id) ?? null,
    findArticleBySlug: async (_w, _l, slug) => [...articles.values()].find((a) => a.slug === slug) ?? null,
    insertArticle: async (row) => {
      counter += 1
      const created = applyRow(article({ id: `new-${counter}`, slug: row.slug as string, title: row.title as string }), row)
      articles.set(created.id, created)
      return created
    },
    updateArticle: async (id, row) => {
      const updated = applyRow(articles.get(id) as ContentArticle, row)
      articles.set(id, updated)
      return updated
    },
    setArticleStatus: async (id, status, extra) => {
      const updated = { ...(articles.get(id) as ContentArticle), status, publishedAt: extra.publishedAt ?? articles.get(id)?.publishedAt ?? null }
      articles.set(id, updated)
      return updated
    },
    softDeleteArticle: async (id) => {
      articles.delete(id)
    },
    replaceArticleTags: async () => undefined,
    listRevisions: notUsed,
    insertRevision: async (articleId) => {
      revisions.push(articleId)
      return { id: 'r', articleId, revisionNumber: revisions.length, snapshot: {}, createdBy: null, createdAt: '' }
    },
    listCategories: async () => CATEGORIES,
    findCategoryById: async (id) => CATEGORIES.find((c) => c.id === id) ?? null,
    insertCategory: notUsed,
    updateCategory: notUsed,
    listTags: notUsed,
    insertTag: notUsed,
    listAuthors: notUsed,
    findAuthorById: async () => null,
    insertAuthor: notUsed,
    updateAuthor: notUsed,
    listPublishedArticles: notUsed,
    findPublishedArticleBySlug: notUsed,
    countPublishedByCategory: notUsed,
    findPublicMediaPaths: notUsed,
    findSlugRedirect: notUsed,
    recordSlugHistory: async (entry) => {
      slugHistory.push({ oldSlug: entry.oldSlug, articleId: entry.articleId })
    },
  }
  return { repository, articles, slugHistory, revisions }
}

function service(repository: ContentRepository, audit = vi.fn(async () => undefined)) {
  return new ContentService(repository, async () => 'org-1', audit)
}

describe('ContentService.createArticle', () => {
  it('generates a Vietnamese-safe slug and writes a revision + audit entry', async () => {
    const { repository, revisions } = makeRepository()
    const audit = vi.fn(async () => undefined)
    const created = await service(repository, audit).createArticle(
      actor(EDITOR),
      { websiteId: WEBSITE, locale: 'vi', title: 'Kinh nghiệm xin visa Nhật Bản', primaryCategoryId: CATEGORY_ID, body: [], schemaType: 'Article', isFeatured: false, tagIds: [] },
      'req-1',
    )
    expect(created.slug).toBe('kinh-nghiem-xin-visa-nhat-ban')
    expect(revisions).toHaveLength(1)
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'content.article.created' }))
  })

  it('adds a suffix when the generated slug is taken', async () => {
    const { repository } = makeRepository([article({ slug: 'visa-han-quoc' })])
    const created = await service(repository).createArticle(
      actor(EDITOR),
      { websiteId: WEBSITE, locale: 'vi', title: 'Visa Hàn Quốc', primaryCategoryId: CATEGORY_ID, body: [], schemaType: 'Article', isFeatured: false, tagIds: [] },
      'req-1',
    )
    expect(created.slug).toBe('visa-han-quoc-2')
  })

  it('rejects an explicit slug that collides with a category', async () => {
    const { repository } = makeRepository()
    await expect(
      service(repository).createArticle(
        actor(EDITOR),
        { websiteId: WEBSITE, locale: 'vi', title: 'x', slug: 'visa', primaryCategoryId: CATEGORY_ID, body: [], schemaType: 'Article', isFeatured: false, tagIds: [] },
        'req-1',
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('requires website access', async () => {
    const { repository } = makeRepository()
    const svc = new ContentService(repository, async () => 'other-org', vi.fn(async () => undefined))
    await expect(
      svc.createArticle(
        actor(EDITOR),
        { websiteId: WEBSITE, locale: 'vi', title: 'x', primaryCategoryId: CATEGORY_ID, body: [], schemaType: 'Article', isFeatured: false, tagIds: [] },
        'req-1',
      ),
    ).rejects.toMatchObject({ code: 'WEBSITE_ACCESS_DENIED' })
  })
})

describe('ContentService workflow', () => {
  it('an editor cannot publish or skip review', async () => {
    const { repository } = makeRepository([article({ status: 'APPROVED' })])
    await expect(service(repository).publish(actor(EDITOR), 'a-1', {}, 'r')).rejects.toMatchObject({ code: 'FORBIDDEN' })

    const draft = makeRepository([article({ status: 'DRAFT' })])
    await expect(service(draft.repository).publish(actor(PUBLISHER), 'a-1', {}, 'r')).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('draft → review → approved → published sets publishedAt', async () => {
    const { repository, articles } = makeRepository([article()])
    const svc = service(repository)
    await svc.submitForReview(actor(EDITOR), 'a-1', 'r')
    await svc.approve(actor(PUBLISHER), 'a-1', 'r')
    const published = await svc.publish(actor(PUBLISHER), 'a-1', {}, 'r')
    expect(published.status).toBe('PUBLISHED')
    expect(articles.get('a-1')?.publishedAt).not.toBeNull()
  })

  it('publish keeps the date the editor picked', async () => {
    const { repository, articles } = makeRepository([article({ status: 'APPROVED' })])
    await service(repository).publish(actor(PUBLISHER), 'a-1', { publishedAt: '2026-10-02T03:00:00.000Z' }, 'r')
    expect(articles.get('a-1')?.publishedAt).toBe('2026-10-02T03:00:00.000Z')
  })

  it('only a publisher can change the date of a live article', async () => {
    const { repository, articles } = makeRepository([article({ status: 'PUBLISHED', publishedAt: '2026-11-01T00:00:00Z' })])
    await expect(service(repository).setPublishedAt(actor(EDITOR), 'a-1', '2026-10-01T00:00:00Z', 'r')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await service(repository).setPublishedAt(actor(PUBLISHER), 'a-1', '2026-10-01T00:00:00Z', 'r')
    expect(articles.get('a-1')?.publishedAt).toBe('2026-10-01T00:00:00Z')
  })

  it('a future date schedules instead of publishing', async () => {
    const { repository } = makeRepository([article({ status: 'APPROVED' })])
    const result = await service(repository).publish(actor(PUBLISHER), 'a-1', { scheduledPublishAt: '2099-01-01T00:00:00Z' }, 'r')
    expect(result.status).toBe('SCHEDULED')
  })
})

describe('ContentService.updateArticle', () => {
  it('an editor cannot edit a live article', async () => {
    const { repository } = makeRepository([article({ status: 'PUBLISHED', publishedAt: '2026-11-01T00:00:00Z' })])
    await expect(service(repository).updateArticle(actor(EDITOR), 'a-1', { title: 'x' }, 'r')).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('renaming a published article records the old slug for a 301', async () => {
    const { repository, slugHistory } = makeRepository([article({ status: 'PUBLISHED', publishedAt: '2026-11-01T00:00:00Z' })])
    const updated = await service(repository).updateArticle(actor(PUBLISHER), 'a-1', { slug: 'visa-han-quoc-2027' }, 'r')
    expect(updated.slug).toBe('visa-han-quoc-2027')
    expect(slugHistory).toEqual([{ oldSlug: 'visa-han-quoc', articleId: 'a-1' }])
  })

  it('renaming a draft does not record slug history', async () => {
    const { repository, slugHistory } = makeRepository([article()])
    await service(repository).updateArticle(actor(EDITOR), 'a-1', { slug: 'ten-moi' }, 'r')
    expect(slugHistory).toEqual([])
  })

  it('rejects a stale save (optimistic lock)', async () => {
    const { repository } = makeRepository([article({ updatedAt: '2026-11-02T00:00:00.000Z' })])
    await expect(
      service(repository).updateArticle(actor(EDITOR), 'a-1', { title: 'x', expectedUpdatedAt: '2026-11-01T00:00:00.000Z' }, 'r'),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})

describe('ContentService pipeline rules (P1)', () => {
  const editor = (userId: string, roles: string[] = ['CONTENT_EDITOR']) => actor(PUBLISHER, { userId, roles })

  it('a Biên tập viên cannot approve a post they created', async () => {
    const { repository } = makeRepository([article({ status: 'IN_REVIEW', createdBy: 'user-ha' })])
    await expect(service(repository).approve(editor('user-ha'), 'a-1', 'r')).rejects.toMatchObject({ code: 'FORBIDDEN', message: expect.stringContaining('Không tự duyệt') })
  })

  it('another Biên tập viên may approve it', async () => {
    const { repository } = makeRepository([article({ status: 'IN_REVIEW', createdBy: 'user-ha' })])
    await expect(service(repository).approve(editor('user-lan'), 'a-1', 'r')).resolves.toMatchObject({ status: 'APPROVED' })
  })

  it('a Quản trị viên may approve their own post', async () => {
    for (const role of ['SUPER_ADMIN', 'ADMIN']) {
      const { repository } = makeRepository([article({ status: 'IN_REVIEW', createdBy: 'owner' })])
      await expect(service(repository).approve(editor('owner', [role]), 'a-1', 'r')).resolves.toMatchObject({ status: 'APPROVED' })
    }
  })

  it('returning a post needs the review right and a reason, and records the reason', async () => {
    const seed = () => makeRepository([article({ status: 'IN_REVIEW', createdBy: 'user-lan' })])

    let repo = seed()
    await expect(service(repo.repository).returnToWriter(actor(EDITOR, { userId: 'user-x' }), 'a-1', 'Thiếu giá tour', 'r')).rejects.toMatchObject({ code: 'FORBIDDEN' })

    repo = seed()
    await expect(service(repo.repository).returnToWriter(editor('user-ha'), 'a-1', '  ', 'r')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(repo.articles.get('a-1')?.status).toBe('IN_REVIEW')

    repo = seed()
    const audit = vi.fn(async () => undefined)
    const returned = await service(repo.repository, audit).returnToWriter(editor('user-ha'), 'a-1', 'Thêm giá   tour và lịch khởi hành', 'r')
    expect(returned.status).toBe('DRAFT')
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'content.article.returned', reason: 'Thêm giá tour và lịch khởi hành' }))
  })

  it('only a post waiting for review can be returned', async () => {
    const { repository } = makeRepository([article({ status: 'DRAFT' })])
    await expect(service(repository).returnToWriter(editor('user-ha'), 'a-1', 'Thiếu ảnh bìa', 'r')).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})
