import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import type { Database } from '@/shared/supabase/database.types'
import { FAQ_LOCALE, MAIN_SITE_WEBSITE_ID, faqCategoryPrefix, type FaqPageKey } from '@/lib/faq/faq-pages'

export type PublicFaqItem = { id: string; question: string; answer: string }
export type PublicFaqGroup = { id: string; title: string; items: PublicFaqItem[] }

/**
 * Published Hỏi đáp for a public page, from the CMS tables.
 *
 * Uses a cookie-less anon client so the page stays statically rendered
 * (ISR) instead of turning dynamic per request; RLS only exposes ACTIVE
 * rows to anon. Returns `null` when the CMS has nothing for this page or
 * cannot be reached, so the caller falls back to the copy shipped in
 * code and the page is never left without its Q&A.
 */
export const getPublicFaqGroups = cache(async (pageKey: FaqPageKey): Promise<PublicFaqGroup[] | null> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return null

  try {
    const client = createClient<Database>(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: publicDataFetch('faq') },
    })

    const { data: categories, error: categoryError } = await client
      .from('faq_categories')
      .select('id, name, slug, position')
      .eq('website_id', MAIN_SITE_WEBSITE_ID)
      .eq('status', 'ACTIVE')
      .like('slug', `${faqCategoryPrefix(pageKey)}%`)
      .order('position')
    if (categoryError || !categories || categories.length === 0) return null

    const { data: faqs, error: faqError } = await client
      .from('faqs')
      .select('id, faq_category_id, question, answer, position')
      .in(
        'faq_category_id',
        categories.map((category) => category.id),
      )
      .eq('locale', FAQ_LOCALE)
      .eq('status', 'ACTIVE')
      .order('position')
    if (faqError || !faqs) return null

    const groups = categories
      .map((category) => ({
        id: category.slug.slice(faqCategoryPrefix(pageKey).length),
        title: category.name,
        items: faqs
          .filter((faq) => faq.faq_category_id === category.id)
          .map((faq) => ({ id: faq.id, question: faq.question, answer: faq.answer })),
      }))
      .filter((group) => group.items.length > 0)

    return groups.length > 0 ? groups : null
  } catch {
    return null
  }
})
