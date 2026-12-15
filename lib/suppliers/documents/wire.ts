import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { SupplierDocRepository } from '@/lib/suppliers/documents/repository'
import { SupplierDocService } from '@/lib/suppliers/documents/service'
import { putSupplierFile, removeSupplierFile, sha256Hex, signSupplierFile } from '@/lib/suppliers/documents/files'
import { SupplierRepository } from '@/lib/suppliers/repository'

/** Session client for rows (RLS), service role only inside files.ts for the locked bucket. */
export async function supplierDocContext() {
  const client = await getServerSupabaseClient()
  const service = new SupplierDocService(
    new SupplierDocRepository(client),
    { put: putSupplierFile, remove: removeSupplierFile, sign: signSupplierFile, sha256: sha256Hex },
    recordAuditLog,
  )
  return { client, service, suppliers: new SupplierRepository(client), docs: new SupplierDocRepository(client) }
}
