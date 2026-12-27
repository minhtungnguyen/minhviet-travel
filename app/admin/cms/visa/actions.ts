'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requirePermission, requireWebsiteAccess, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { newRequestId } from '@/shared/http/request-id'
import { MAIN_SITE_WEBSITE_ID, slugifyVi } from '@/lib/faq/faq-pages'
import { visaCatalog, visaSupportServices } from '@/lib/visa/visa-catalog'
import {
  countryToInput,
  supportServiceToInput,
  visaCatalogEntryInputSchema,
  type VisaCatalogEntryInput,
  type VisaCatalogKind,
} from '@/lib/visa/visa-catalog-schema'

export type VisaCatalogActionResult = { ok: true } | { ok: false; message: string }

const PERMISSION = 'cms.page.update'
const TABLE = 'visa_catalog_entries'

/**
 * `visa_catalog_entries` is not in database.types.ts until the migration
 * is applied and types are regenerated, so writes go through an untyped
 * client; every input is parsed by Zod first.
 */
async function authorize() {
  const actor = await resolveActor()
  requirePermission(actor, PERMISSION)
  const typedClient = await getServerSupabaseClient()
  const organizationId = await resolveWebsiteOrganizationId(typedClient, MAIN_SITE_WEBSITE_ID)
  const client = typedClient as unknown as SupabaseClient
  requireWebsiteAccess(actor, { id: MAIN_SITE_WEBSITE_ID, organizationId })
  return { actor, client, organizationId }
}

type Ctx = Awaited<ReturnType<typeof authorize>>

async function audit(ctx: Ctx, action: string, entityId: string | null) {
  await recordAuditLog({
    actorUserId: ctx.actor.userId,
    organizationId: ctx.organizationId,
    websiteId: MAIN_SITE_WEBSITE_ID,
    action,
    entityType: 'visa_catalog_entry',
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
  })
}

function refresh() {
  expirePublicData('visa')
  revalidatePath('/admin/cms/visa')
  revalidatePath('/visa')
}

function toMessage(error: unknown) {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.'
  const message = error instanceof Error ? error.message : 'Có lỗi xảy ra.'
  if (/does not exist|schema cache/i.test(message)) return 'Bảng danh mục visa chưa có trên cơ sở dữ liệu này. Cần chạy migration 0025 trước.'
  if (/duplicate key|unique/i.test(message)) return 'Mã (slug) này đã có, hãy đặt mã khác.'
  return message
}

async function run(fn: () => Promise<void>): Promise<VisaCatalogActionResult> {
  try {
    await fn()
    refresh()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

function toRow(entry: z.output<typeof visaCatalogEntryInputSchema>) {
  const isCountry = entry.kind === 'COUNTRY'
  return {
    kind: entry.kind,
    slug: entry.slug || slugifyVi(entry.name),
    name: entry.name,
    region: isCountry ? entry.region : null,
    processing: isCountry ? entry.processing : null,
    apply_note: isCountry ? entry.applyNote : null,
    summary: isCountry ? null : entry.summary,
    services: isCountry ? entry.services : [],
    image_src: isCountry ? entry.imageSrc : null,
    image_alt: isCountry ? entry.imageAlt : null,
    is_evisa: isCountry ? entry.isEvisa : false,
    status: entry.status,
  }
}

async function nextPosition(ctx: Ctx, kind: VisaCatalogKind) {
  const { data, error } = await ctx.client
    .from(TABLE)
    .select('position')
    .eq('website_id', MAIN_SITE_WEBSITE_ID)
    .eq('kind', kind)
    .order('position', { ascending: false })
    .limit(1)
  if (error) throw new Error(error.message)
  return ((data?.[0] as { position?: number } | undefined)?.position ?? -1) + 1
}

export async function saveVisaCatalogEntryAction(id: string | null, input: VisaCatalogEntryInput): Promise<VisaCatalogActionResult> {
  return run(async () => {
    const ctx = await authorize()
    const entry = visaCatalogEntryInputSchema.parse(input)
    const row = toRow(entry)
    if (id) {
      const { error } = await ctx.client.from(TABLE).update({ ...row, updated_by: ctx.actor.userId }).eq('id', id)
      if (error) throw new Error(error.message)
      await audit(ctx, 'visa_catalog.update', id)
    } else {
      const { data, error } = await ctx.client
        .from(TABLE)
        .insert({
          ...row,
          website_id: MAIN_SITE_WEBSITE_ID,
          position: await nextPosition(ctx, entry.kind),
          created_by: ctx.actor.userId,
          updated_by: ctx.actor.userId,
        })
        .select('id')
        .single()
      if (error) throw new Error(error.message)
      await audit(ctx, 'visa_catalog.create', (data as { id: string }).id)
    }
  })
}

export async function setVisaCatalogStatusAction(id: string, status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'): Promise<VisaCatalogActionResult> {
  return run(async () => {
    const ctx = await authorize()
    const parsed = z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).parse(status)
    const { error } = await ctx.client.from(TABLE).update({ status: parsed, updated_by: ctx.actor.userId }).eq('id', id)
    if (error) throw new Error(error.message)
    await audit(ctx, `visa_catalog.status.${parsed.toLowerCase()}`, id)
  })
}

/** Swap positions with the neighbour above (-1) or below (+1) in the same list. */
export async function moveVisaCatalogEntryAction(id: string, direction: -1 | 1): Promise<VisaCatalogActionResult> {
  return run(async () => {
    const ctx = await authorize()
    const { data: current, error } = await ctx.client.from(TABLE).select('id, kind, position').eq('id', id).single()
    if (error || !current) throw new Error(error?.message ?? 'Không tìm thấy mục này.')
    const { kind, position } = current as { kind: VisaCatalogKind; position: number }

    const query = ctx.client
      .from(TABLE)
      .select('id, position')
      .eq('website_id', MAIN_SITE_WEBSITE_ID)
      .eq('kind', kind)
      .neq('status', 'ARCHIVED')
    const { data: neighbours, error: neighbourError } =
      direction < 0
        ? await query.lt('position', position).order('position', { ascending: false }).limit(1)
        : await query.gt('position', position).order('position', { ascending: true }).limit(1)
    if (neighbourError) throw new Error(neighbourError.message)
    const neighbour = neighbours?.[0] as { id: string; position: number } | undefined
    if (!neighbour) return

    for (const [rowId, newPosition] of [
      [id, neighbour.position],
      [neighbour.id, position],
    ] as const) {
      const { error: moveError } = await ctx.client.from(TABLE).update({ position: newPosition }).eq('id', rowId)
      if (moveError) throw new Error(moveError.message)
    }
    await audit(ctx, 'visa_catalog.reorder', id)
  })
}

/** Copy the catalogue shipped in code into the table, once. */
export async function importDefaultVisaCatalogAction(): Promise<VisaCatalogActionResult> {
  return run(async () => {
    const ctx = await authorize()
    const { data: existing, error } = await ctx.client.from(TABLE).select('id').eq('website_id', MAIN_SITE_WEBSITE_ID).limit(1)
    if (error) throw new Error(error.message)
    if (existing && existing.length > 0) throw new Error('Danh mục visa đã có trong CMS, không nạp lại để tránh trùng.')

    const inputs = [
      ...visaCatalog.map(countryToInput),
      ...visaSupportServices.map((service) => supportServiceToInput(service, slugifyVi(service.title))),
    ]
    const positions: Record<VisaCatalogKind, number> = { COUNTRY: 0, FOREIGNER_SERVICE: 0 }
    const rows = inputs.map((input) => {
      const row = toRow(visaCatalogEntryInputSchema.parse(input))
      return {
        ...row,
        website_id: MAIN_SITE_WEBSITE_ID,
        position: positions[row.kind]++,
        created_by: ctx.actor.userId,
        updated_by: ctx.actor.userId,
      }
    })
    const { error: insertError } = await ctx.client.from(TABLE).insert(rows)
    if (insertError) throw new Error(insertError.message)
    await audit(ctx, 'visa_catalog.import_default', null)
  })
}
