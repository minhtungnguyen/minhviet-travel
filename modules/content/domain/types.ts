import type { ArticleBlock } from '@/modules/content/schemas/content.schema'

export type ContentLifecycleStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED'
export type ContentSchemaType = 'Article' | 'BlogPosting' | 'NewsArticle'
export type EntityStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'

export type ContentCategory = {
  id: string
  websiteId: string
  parentId: string | null
  locale: string
  slug: string
  name: string
  description: string | null
  position: number
  status: EntityStatus
  /** Landing settings JSON (migration 0023), validated by the reader. */
  landing?: unknown
}

export type ContentTag = {
  id: string
  websiteId: string
  locale: string
  slug: string
  name: string
}

export type ContentAuthor = {
  id: string
  websiteId: string | null
  userId: string | null
  slug: string
  displayName: string
  avatarMediaId: string | null
  positionTitle: string | null
  bio: string | null
  expertise: string[]
  sameAs: string[]
  status: EntityStatus
}

export type ContentArticle = {
  id: string
  websiteId: string
  locale: string
  slug: string
  primaryCategoryId: string
  authorId: string | null
  reviewerId: string | null
  status: ContentLifecycleStatus
  title: string
  excerpt: string | null
  body: ArticleBlock[]
  featuredMediaId: string | null
  /** Site image (/public path) used as cover when there is no featured media. */
  coverImagePath: string | null
  schemaType: ContentSchemaType
  isFeatured: boolean
  readingMinutes: number | null
  scheduledPublishAt: string | null
  publishedAt: string | null
  contentModifiedAt: string | null
  tagIds: string[]
  /** Staff user who created the post (content_articles.created_by): the "người viết" for the no-self-approval rule. */
  createdBy?: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type ContentArticleRevision = {
  id: string
  articleId: string
  revisionNumber: number
  snapshot: Record<string, unknown>
  createdBy: string | null
  createdAt: string
}
