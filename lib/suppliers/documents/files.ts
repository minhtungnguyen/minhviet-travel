import 'server-only'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'

/**
 * Bucket `supplier-private` (migration 0054): no storage policy for any
 * signed-in role, so files are only written / signed here with the service
 * role, AFTER SupplierDocService checked the permission and RLS returned the
 * document row. Links last 5 minutes.
 */
export const SUPPLIER_BUCKET = 'supplier-private'
export const SIGNED_LINK_SECONDS = 5 * 60

const storage = () => (getAdminSupabaseClient() as unknown as SupabaseClient).storage.from(SUPPLIER_BUCKET)

export const sha256Hex = (data: Buffer) => createHash('sha256').update(data).digest('hex')

export async function putSupplierFile(path: string, data: Buffer, mime: string) {
  const { error } = await storage().upload(path, data, { contentType: mime, upsert: false })
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new Error('Kho file khóa chưa có: cần chạy SQL 0054.')
    throw new Error(`Không lưu được file: ${error.message}`)
  }
}

export async function removeSupplierFile(path: string) {
  await storage().remove([path])
}

export async function signSupplierFile(path: string, downloadName: string) {
  const { data, error } = await storage().createSignedUrl(path, SIGNED_LINK_SECONDS, { download: downloadName })
  if (error || !data) return null
  return data.signedUrl
}
