import { SITE_URL, ORGANIZATION_NAME, ORGANIZATION_LOGO, ORGANIZATION_SAME_AS } from '@/constants/seo'
import { shareImage } from '@/lib/media/optimized-image'
import type { PublicArticleCard, PublicArticleDetail, PublicAuthor } from '@/lib/content/content-public'
import type { Crumb } from '@/components/content/breadcrumb'

/**
 * Structured data for the Content Hub. One @graph per page, Organization
 * referenced by the same @id the homepage uses (`/#organization`), so the
 * site describes one publisher instead of several copies.
 *
 * Schema type per article comes from the editor (`schema_type`):
 * NewsArticle only for "Tin tức Minh Việt" style news, Article/BlogPosting
 * for evergreen travel guides (CONTENT-HUB-AUDIT.md §9.3).
 *
 * FAQ blocks are rendered for readers but NOT emitted as FAQPage: Google
 * only shows FAQ rich results for government/health sites since 2023.
 */

const organization = {
  '@type': 'TravelAgency',
  '@id': `${SITE_URL}/#organization`,
  name: ORGANIZATION_NAME,
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}${ORGANIZATION_LOGO}` },
  sameAs: ORGANIZATION_SAME_AS,
}

function absolute(raw: string): string {
  const url = shareImage(raw)
  return url.startsWith('http') ? url : `${SITE_URL}${url}`
}

function breadcrumbList(items: Crumb[], pageUrl: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.href ? absolute(item.href) : pageUrl,
    })),
  }
}

function person(author: PublicAuthor) {
  return {
    '@type': 'Person',
    name: author.displayName,
    ...(author.positionTitle ? { jobTitle: author.positionTitle } : {}),
    ...(author.sameAs.length ? { sameAs: author.sameAs } : {}),
    ...(author.expertise.length ? { knowsAbout: author.expertise } : {}),
  }
}

function serialize(graph: unknown) {
  // Escape "<" so article text can never close the <script> element.
  return JSON.stringify(graph).replace(/</g, '\\u003c')
}

export function ContentListingJsonLd({ name, description, pageUrl, crumbs, articles }: { name: string; description: string; pageUrl: string; crumbs: Crumb[]; articles: PublicArticleCard[] }) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      breadcrumbList(crumbs, pageUrl),
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#page`,
        url: pageUrl,
        name,
        description,
        inLanguage: 'vi-VN',
        publisher: { '@id': `${SITE_URL}/#organization` },
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: articles.map((article, index) => ({ '@type': 'ListItem', position: index + 1, url: absolute(article.href), name: article.title })),
        },
      },
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(graph) }} />
}

export function ContentArticleJsonLd({ article, pageUrl, crumbs }: { article: PublicArticleDetail; pageUrl: string; crumbs: Crumb[] }) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      breadcrumbList(crumbs, pageUrl),
      {
        '@type': article.schemaType,
        '@id': `${pageUrl}#article`,
        mainEntityOfPage: pageUrl,
        headline: article.title.slice(0, 110),
        description: article.seo.description || article.excerpt,
        image: [absolute(article.seo.ogImage ?? article.image.src)],
        datePublished: article.publishedAt,
        dateModified: article.modifiedAt ?? article.publishedAt,
        inLanguage: 'vi-VN',
        ...(article.category ? { articleSection: article.category.name } : {}),
        author: article.author ? person(article.author) : { '@id': `${SITE_URL}/#organization` },
        publisher: { '@id': `${SITE_URL}/#organization` },
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(graph) }} />
}
