import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import type { PartnerCategory } from '@/lib/partners/partners'

export type AdminPartner = {
  id: string
  name: string
  category: PartnerCategory
  logoUrl: string | null
  websiteUrl: string | null
  showOnHome: boolean
  position: number
  isActive: boolean
}

const toAdmin = (r: Record<string, unknown>): AdminPartner => ({
  id: String(r.id),
  name: String(r.name ?? ''),
  category: r.category as PartnerCategory,
  logoUrl: (r.logo_url as string | null) || null,
  websiteUrl: (r.website_url as string | null) || null,
  showOnHome: Boolean(r.show_on_home),
  position: Number(r.position ?? 0),
  isActive: Boolean(r.is_active),
})

/** Session client (RLS: cms.partner.*), untyped until database.types is regenerated. */
export async function partnerClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

export async function listAdminPartners(): Promise<AdminPartner[]> {
  const client = await partnerClient()
  const { data, error } = await client
    .from('partners')
    .select('*')
    .eq('website_id', cmsWebsiteId())
    .is('deleted_at', null)
    .order('category')
    .order('position')
    .order('name')
  if (error) throw new Error(error.message)
  return (data ?? []).map(toAdmin)
}

export async function getAdminPartner(id: string): Promise<AdminPartner | null> {
  const client = await partnerClient()
  const { data, error } = await client.from('partners').select('*').eq('id', id).is('deleted_at', null).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? toAdmin(data) : null
}

export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /does not exist|schema cache|relation .*partners/i.test(message)
}
