'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { z, ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { MasterDataService } from '@/modules/master-data/application/master-data.service'
import { SupabaseMasterDataRepository } from '@/modules/master-data/infrastructure/master-data.repository'
import { countryCreateSchema } from '@/modules/master-data/schemas/master-data.schema'
import { loadSharedCountries } from '@/lib/countries/load'
import { findNameConflict } from '@/lib/countries/model'
import { newRequestId } from '@/shared/http/request-id'

const inputSchema = countryCreateSchema
  .pick({ name: true, nameVi: true, region: true, tourCode: true, aliases: true })
  .required({ nameVi: true, region: true, tourCode: true, aliases: true })
  .extend({
    code: z.string().regex(/^[A-Z]{2}$/, 'Mã quốc tế gồm đúng 2 chữ in hoa, vd JP'),
    name: z.string().trim().min(1, 'Nhập tên tiếng Anh').max(100),
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })

export type SaveCountryInput = z.input<typeof inputSchema>
export type SaveCountryResult = { ok: true } | { ok: false; message: string }

export async function saveCountryAction(isNew: boolean, raw: SaveCountryInput): Promise<SaveCountryResult> {
  try {
    const actor = await resolveActor()
    const { code, status, ...fields } = inputSchema.parse(raw)
    const client = await getServerSupabaseClient()
    const countries = await loadSharedCountries(client)
    if (!countries) return { ok: false, message: 'Danh mục nước chưa bật: cần chạy migration 0067 trên database.' }
    const existing = countries.find((c) => c.code === code)
    if (isNew && existing) return { ok: false, message: `Mã ${code} đã có: ${existing.name}. Tìm nước này trong danh sách để sửa.` }
    const conflict = findNameConflict(countries, { code, name: fields.nameVi, nameEn: fields.name, aliases: fields.aliases })
    if (conflict) return { ok: false, message: `Tên "${conflict.name}" đang thuộc nước ${conflict.country.name}. Một tên chỉ dùng cho một nước.` }

    const service = new MasterDataService(new SupabaseMasterDataRepository(client), recordAuditLog)
    if (isNew) await service.createCountry(actor, { code, ...fields }, newRequestId())
    else await service.updateCountry(actor, code, { ...fields, status }, newRequestId())

    // A renamed country renames it in every tour (trigger of migration 0067).
    expirePublicData('group-tours')
    revalidatePath('/admin/danh-muc-nuoc')
    revalidatePath('/admin/tour-ghep', 'layout')
    revalidatePath('/', 'page')
    revalidatePath('/tour-ghep-quoc-te', 'layout')
    return { ok: true }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
