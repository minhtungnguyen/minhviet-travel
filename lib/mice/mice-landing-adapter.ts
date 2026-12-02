import type { MicePageContent } from '@/lib/mice/mice-page-content'
import type { MiceLandingContent } from '@/types/mice'

const NOW = '2026-12-02T00:00:00.000Z'
const base = (id: string, order: number, title: string) => ({
  id,
  slug: id,
  title,
  order,
  isActive: true,
  locale: 'vi',
  createdAt: NOW,
  updatedAt: NOW,
})

/** CMS document (flat, editor-friendly) → the richer entity shape the /mice components were built on. Pure. */
export function toMiceLandingContent(c: MicePageContent): MiceLandingContent {
  return {
    seo: {
      title: c.seo.title,
      description: c.seo.description,
      canonicalPath: '/mice',
      ogImage: c.seo.ogImage,
    },
    hero: {
      eyebrow: c.hero.eyebrow,
      headline: c.hero.headline,
      supportingCopy: c.hero.supportingCopy,
      primaryCta: c.hero.primaryCta,
      secondaryCta: c.hero.secondaryCta,
      image: { ...c.hero.image, width: 1600, height: 1067 },
    },
    objectives: c.objectives.items.map((o, i) => ({
      ...base(o.id, i + 1, o.title),
      description: o.description,
      relatedHref: o.href || undefined,
    })),
    solutions: c.solutions.items.map((s, i) => ({
      ...base(s.type, i + 1, s.displayName),
      subtitle: s.termEn,
      type: s.type,
      termEn: s.termEn,
      displayName: s.displayName,
      objective: s.objective,
      audienceFit: s.audienceFit,
      applications: s.applications,
      typicalComponents: s.typicalComponents,
      ctaLabel: s.ctaLabel,
      coverImage: s.image.src,
      coverImageAlt: s.image.alt,
    })),
    benefitCategories: c.benefits.categories.map((cat) => ({
      id: cat.id,
      title: cat.title,
      benefits: cat.items.map((label, i) => ({ id: `${cat.id}-${i}`, label })),
    })),
    process: c.process.steps.map((p, i) => ({
      id: `p${i + 1}`,
      order: i + 1,
      title: p.title,
      description: p.description,
      outputs: p.outputs,
    })),
    componentGroups: c.components.groups.map((g, i) => ({
      id: `grp-${i}`,
      label: g.label,
      items: g.items,
    })),
    programIdeas: c.programIdeas.items.map((p, i) => ({
      ...base(`idea-${i}`, i + 1, p.title),
      subtitle: p.subtitle,
      programType: p.programType,
      objective: p.subtitle,
      durationLabel: p.durationLabel,
      keyComponents: p.keyComponents,
      coverImage: p.image.src,
      coverImageAlt: p.image.alt,
    })),
    caseStudies: [],
    mediaItems: c.media.items.map((m, i) => ({
      ...base(`media-${i}`, i + 1, m.title),
      kind: 'video' as const,
      coverImage: m.image.src,
      coverImageAlt: m.image.alt,
    })),
    verifiedStats: [],
    capabilityPoints: c.capability.points.map((p, i) => ({
      id: `cap-${i}`,
      title: p.title,
      description: p.description,
    })),
    faqs: c.faq.items.map((f, i) => ({
      ...base(`faq-${i}`, i + 1, f.question),
      question: f.question,
      answer: f.answer,
    })),
    finalCta: c.finalCta,
  }
}
