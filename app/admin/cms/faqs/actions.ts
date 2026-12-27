'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { z } from 'zod'
import { requirePermission, requireWebsiteAccess, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { newRequestId } from '@/shared/http/request-id'
import {
  FAQ_LOCALE,
  FAQ_PAGES,
  MAIN_SITE_WEBSITE_ID,
  faqCategoryPrefix,
  faqCategorySlug,
  isFaqPageKey,
  slugifyVi,
  type FaqPageKey,
} from '@/lib/faq/faq-pages'
import { flightFaqGroups } from '@/lib/flight/flight-service-content'
import { visaFaqGroups } from '@/lib/visa/visa-service-content'
import { insuranceFaqGroups } from '@/lib/insurance/insurance-service-content'
import { generalFaqGroups } from '@/lib/support/general-faq'

export type ActionResult = { ok: true } | { ok: false; message: string }

const PERMISSION = 'cms.faq.update'

/** Copy shipped in code per page: what "Nạp nội dung hiện có" imports. */
const DEFAULT_CONTENT: Record<FaqPageKey, { id: string; title: string; items: { question: string; answer: string }[] }[]> = {
  chung: generalFaqGroups,
  've-may-bay': flightFaqGroups,
  visa: visaFaqGroups,
  insurance: insuranceFaqGroups,
}

const titleSchema = z.string().trim().min(2, 'Tên nhóm quá ngắn.').max(80, 'Tên nhóm tối đa 80 ký tự.')
const questionSchema = z.string().trim().min(5, 'Câu hỏi quá ngắn.').max(300, 'Câu hỏi tối đa 300 ký tự.')
const answerSchema = z.string().trim().min(10, 'Câu trả lời quá ngắn.').max(3000, 'Câu trả lời tối đa 3000 ký tự.')
const statusSchema = z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED'])

type Ctx = Awaited<ReturnType<typeof authorize>>

/** Same checks as CmsService: permission, then access to the main website's organization. */
async function authorize() {
  const actor = await resolveActor()
  requirePermission(actor, PERMISSION)
  const client = await getServerSupabaseClient()
  const organizationId = await resolveWebsiteOrganizationId(client, MAIN_SITE_WEBSITE_ID)
  requireWebsiteAccess(actor, { id: MAIN_SITE_WEBSITE_ID, organizationId })
  return { actor, client, organizationId }
}

async function audit(ctx: Ctx, action: string, entityType: string, entityId: string | null) {
  await recordAuditLog({
    actorUserId: ctx.actor.userId,
    organizationId: ctx.organizationId,
    websiteId: MAIN_SITE_WEBSITE_ID,
    action,
    entityType,
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
  })
}

function refresh(pageKey?: FaqPageKey) {
  expirePublicData('faq')
  revalidatePath('/admin/cms/faqs')
  if (pageKey) revalidatePath(FAQ_PAGES[pageKey].path)
  else for (const page of Object.values(FAQ_PAGES)) revalidatePath(page.path)
  // /hoi-dap lists every page's questions, not only "Hỏi đáp chung".
  revalidatePath(FAQ_PAGES.chung.path)
}

async function run(fn: () => Promise<void>): Promise<ActionResult> {
  try {
    await fn()
    return { ok: true }
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

function assertPage(pageKey: string): FaqPageKey {
  if (!isFaqPageKey(pageKey)) throw new Error('Trang không hợp lệ.')
  return pageKey
}

async function nextPosition(ctx: Ctx, table: 'faq_categories' | 'faqs', filter: { column: string; value: string }) {
  const { data, error } = await ctx.client
    .from(table)
    .select('position')
    .eq(filter.column, filter.value)
    .order('position', { ascending: false })
    .limit(1)
  if (error) throw new Error(error.message)
  return (data?.[0]?.position ?? -1) + 1
}

/* ---------------------------------------------------------------- */
/* Import the copy shipped in code                                   */
/* ---------------------------------------------------------------- */

export async function importDefaultFaqsAction(pageKeyInput: string): Promise<ActionResult> {
  return run(async () => {
    const pageKey = assertPage(pageKeyInput)
    const ctx = await authorize()

    const { data: existing, error } = await ctx.client
      .from('faq_categories')
      .select('id')
      .eq('website_id', MAIN_SITE_WEBSITE_ID)
      .like('slug', `${faqCategoryPrefix(pageKey)}%`)
      .limit(1)
    if (error) throw new Error(error.message)
    if (existing && existing.length > 0) throw new Error('Trang này đã có Hỏi đáp trong CMS, không nạp lại để tránh trùng.')

    for (const [groupIndex, group] of DEFAULT_CONTENT[pageKey].entries()) {
      const { data: category, error: categoryError } = await ctx.client
        .from('faq_categories')
        .insert({
          website_id: MAIN_SITE_WEBSITE_ID,
          name: group.title,
          slug: faqCategorySlug(pageKey, group.id),
          position: groupIndex,
          status: 'ACTIVE',
        })
        .select('id')
        .single()
      if (categoryError || !category) throw new Error(categoryError?.message ?? 'Không tạo được nhóm.')

      const { error: faqError } = await ctx.client.from('faqs').insert(
        group.items.map((item, itemIndex) => ({
          faq_category_id: category.id,
          website_id: MAIN_SITE_WEBSITE_ID,
          locale: FAQ_LOCALE,
          question: item.question,
          answer: item.answer,
          position: itemIndex,
          status: 'ACTIVE' as const,
        })),
      )
      if (faqError) throw new Error(faqError.message)
    }

    await audit(ctx, 'cms.faq.imported', 'faq_page', pageKey)
    refresh(pageKey)
  })
}

/* ---------------------------------------------------------------- */
/* Groups (faq_categories)                                           */
/* ---------------------------------------------------------------- */

export async function createFaqGroupAction(pageKeyInput: string, title: string): Promise<ActionResult> {
  return run(async () => {
    const pageKey = assertPage(pageKeyInput)
    const name = titleSchema.parse(title)
    const ctx = await authorize()
    const slugBase = slugifyVi(name) || 'nhom'
    const position = await nextPosition(ctx, 'faq_categories', { column: 'website_id', value: MAIN_SITE_WEBSITE_ID })
    const { data, error } = await ctx.client
      .from('faq_categories')
      .insert({
        website_id: MAIN_SITE_WEBSITE_ID,
        name,
        slug: faqCategorySlug(pageKey, `${slugBase}-${Date.now().toString(36)}`),
        position,
        status: 'ACTIVE',
      })
      .select('id')
      .single()
    if (error || !data) throw new Error(error?.message ?? 'Không tạo được nhóm.')
    await audit(ctx, 'cms.faq_category.created', 'faq_category', data.id)
    refresh(pageKey)
  })
}

export async function updateFaqGroupAction(
  id: string,
  input: { title?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' },
): Promise<ActionResult> {
  return run(async () => {
    const patch: { name?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' } = {}
    if (input.title !== undefined) patch.name = titleSchema.parse(input.title)
    if (input.status !== undefined) patch.status = statusSchema.parse(input.status)
    const ctx = await authorize()
    const { error } = await ctx.client
      .from('faq_categories')
      .update(patch)
      .eq('id', id)
      .eq('website_id', MAIN_SITE_WEBSITE_ID)
    if (error) throw new Error(error.message)
    await audit(ctx, 'cms.faq_category.updated', 'faq_category', id)
    refresh()
  })
}

/* ---------------------------------------------------------------- */
/* Questions (faqs)                                                  */
/* ---------------------------------------------------------------- */

export async function createFaqAction(categoryId: string, question: string, answer: string): Promise<ActionResult> {
  return run(async () => {
    const values = { question: questionSchema.parse(question), answer: answerSchema.parse(answer) }
    const ctx = await authorize()
    const position = await nextPosition(ctx, 'faqs', { column: 'faq_category_id', value: categoryId })
    const { data, error } = await ctx.client
      .from('faqs')
      .insert({
        faq_category_id: categoryId,
        website_id: MAIN_SITE_WEBSITE_ID,
        locale: FAQ_LOCALE,
        ...values,
        position,
        status: 'ACTIVE',
      })
      .select('id')
      .single()
    if (error || !data) throw new Error(error?.message ?? 'Không tạo được câu hỏi.')
    await audit(ctx, 'cms.faq.created', 'faq', data.id)
    refresh()
  })
}

export async function updateFaqAction(
  id: string,
  input: { question?: string; answer?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' },
): Promise<ActionResult> {
  return run(async () => {
    const patch: { question?: string; answer?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' } = {}
    if (input.question !== undefined) patch.question = questionSchema.parse(input.question)
    if (input.answer !== undefined) patch.answer = answerSchema.parse(input.answer)
    if (input.status !== undefined) patch.status = statusSchema.parse(input.status)
    const ctx = await authorize()
    const { error } = await ctx.client.from('faqs').update(patch).eq('id', id).eq('website_id', MAIN_SITE_WEBSITE_ID)
    if (error) throw new Error(error.message)
    await audit(ctx, 'cms.faq.updated', 'faq', id)
    refresh()
  })
}

/* ---------------------------------------------------------------- */
/* Ordering                                                          */
/* ---------------------------------------------------------------- */

/** Moves one row up/down among its siblings and renumbers positions 0..n. */
export async function moveFaqItemAction(
  kind: 'group' | 'faq',
  id: string,
  direction: 'up' | 'down',
  pageKeyInput: string,
): Promise<ActionResult> {
  return run(async () => {
    const pageKey = assertPage(pageKeyInput)
    const ctx = await authorize()

    let siblings: { id: string; position: number }[]
    if (kind === 'group') {
      const { data, error } = await ctx.client
        .from('faq_categories')
        .select('id, position')
        .eq('website_id', MAIN_SITE_WEBSITE_ID)
        .like('slug', `${faqCategoryPrefix(pageKey)}%`)
        .neq('status', 'ARCHIVED')
        .order('position')
      if (error) throw new Error(error.message)
      siblings = data ?? []
    } else {
      const { data: row, error: rowError } = await ctx.client.from('faqs').select('faq_category_id').eq('id', id).single()
      if (rowError || !row) throw new Error(rowError?.message ?? 'Không tìm thấy câu hỏi.')
      const { data, error } = await ctx.client
        .from('faqs')
        .select('id, position')
        .eq('faq_category_id', row.faq_category_id)
        .neq('status', 'ARCHIVED')
        .order('position')
      if (error) throw new Error(error.message)
      siblings = data ?? []
    }

    const index = siblings.findIndex((s) => s.id === id)
    const target = direction === 'up' ? index - 1 : index + 1
    if (index < 0 || target < 0 || target >= siblings.length) return
    const reordered = [...siblings]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]

    const table = kind === 'group' ? 'faq_categories' : 'faqs'
    for (const [position, row] of reordered.entries()) {
      if (row.position === position) continue
      const { error } = await ctx.client.from(table).update({ position }).eq('id', row.id)
      if (error) throw new Error(error.message)
    }
    await audit(ctx, kind === 'group' ? 'cms.faq_category.reordered' : 'cms.faq.reordered', kind === 'group' ? 'faq_category' : 'faq', id)
    refresh(pageKey)
  })
}
