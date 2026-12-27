import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ProductLinkRepository } from '@/lib/suppliers/product-links-repository'
import { ProductLinkService } from '@/lib/suppliers/product-links-service'
import { SupplierRepository } from '@/lib/suppliers/repository'

export async function loadProductLinks() {
  const client = await getServerSupabaseClient()
  const suppliers = new SupplierRepository(client)
  return { suppliers, service: new ProductLinkService(new ProductLinkRepository(client), suppliers, (id) => resolveWebsiteOrganizationId(client, id), recordAuditLog) }
}
