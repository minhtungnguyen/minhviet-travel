'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { leadClient } from '@/app/admin/leads/load'
import { isValidTaxCode, normalizeTaxCode } from '@/lib/crm/customers'

export type CustomerActionResult = { ok: boolean; message: string; id?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NO_PERMISSION: CustomerActionResult = { ok: false, message: 'Bạn không có quyền xem hồ sơ khách hàng.' }
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const orNull = (v: string) => v || null

async function actorWithAccess() {
  const actor = await resolveActor()
  return hasPermission(actor, 'forms.submission.read') ? actor : null
}

async function audit(actor: NonNullable<Awaited<ReturnType<typeof actorWithAccess>>>, action: string, entityType: string, entityId: string) {
  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType,
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
  })
}

const refresh = () => {
  revalidatePath('/admin/khach-hang')
  revalidatePath('/admin/leads')
}

export type AccountInput = { name: string; taxCode: string; address: string; note: string }

function readAccount(input: AccountInput): { fields?: Record<string, unknown>; error?: string } {
  const name = clean(input.name, 200)
  const taxCode = normalizeTaxCode(clean(input.taxCode, 20))
  if (!name) return { error: 'Vui lòng nhập tên công ty.' }
  if (!isValidTaxCode(taxCode)) return { error: 'Mã số thuế gồm 10 số, hoặc 10 số + "-" + 3 số với chi nhánh (VD 0101234567-001).' }
  return { fields: { name, tax_code: orNull(taxCode), address: orNull(clean(input.address, 300)), note: orNull(clean(input.note, 2000)) } }
}

/** A company already has this MST: say whether this person can open it, never who it is. */
async function taxCodeTaken(taxCode: unknown, exceptId?: string): Promise<string | null> {
  const code = normalizeTaxCode(clean(taxCode, 20))
  if (!code) return null
  const client = await leadClient()
  const { data } = await client.rpc('find_account_by_tax_code', { p_tax_code: code })
  const hit = Array.isArray(data) ? (data[0] as { account_id: string | null; can_open: boolean } | undefined) : undefined
  if (!hit || (exceptId && hit.account_id === exceptId)) return null
  return hit.can_open ? 'Mã số thuế này đã có hồ sơ công ty. Hãy tìm công ty đó trong danh sách.' : 'Mã số thuế này đã có hồ sơ do người khác phụ trách. Nhờ quản lý kinh doanh gắn khách cho bạn.'
}

export async function createAccountAction(input: AccountInput, linkLeadId?: string): Promise<CustomerActionResult> {
  try {
    const actor = await actorWithAccess()
    if (!actor) return NO_PERMISSION
    if (!actor.organizationId) return { ok: false, message: 'Tài khoản chưa gắn với công ty.' }
    const { fields, error } = readAccount(input)
    if (error || !fields) return { ok: false, message: error ?? 'Dữ liệu không hợp lệ.' }
    const taken = await taxCodeTaken(fields.tax_code)
    if (taken) return { ok: false, message: taken }
    const client = await leadClient()
    const { data, error: insertError } = await client
      .from('crm_accounts')
      .insert({ ...fields, organization_id: actor.organizationId, website_id: cmsWebsiteId(), created_by: actor.userId })
      .select('id')
      .single()
    if (insertError || !data) return { ok: false, message: insertError?.code === '23505' ? 'Mã số thuế này đã có hồ sơ công ty.' : 'Không tạo được hồ sơ công ty.' }
    const id = String((data as { id: string }).id)
    await audit(actor, 'customer.account.create', 'crm_account', id)
    if (linkLeadId && UUID.test(linkLeadId)) {
      const linked = await linkLeadToAccount(linkLeadId, id)
      if (!linked.ok) return { ok: true, id, message: `Đã tạo công ty, nhưng chưa gắn được yêu cầu: ${linked.message}` }
    }
    refresh()
    return { ok: true, id, message: linkLeadId ? 'Đã tạo công ty và gắn khách vào.' : 'Đã tạo hồ sơ công ty.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Có lỗi xảy ra.' }
  }
}

export async function updateAccountAction(id: string, input: AccountInput): Promise<CustomerActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã hồ sơ không hợp lệ.' }
    const actor = await actorWithAccess()
    if (!actor) return NO_PERMISSION
    const { fields, error } = readAccount(input)
    if (error || !fields) return { ok: false, message: error ?? 'Dữ liệu không hợp lệ.' }
    const taken = await taxCodeTaken(fields.tax_code, id)
    if (taken) return { ok: false, message: taken }
    const client = await leadClient()
    const { data, error: updateError } = await client.from('crm_accounts').update(fields).eq('id', id).select('id')
    if (updateError) return { ok: false, message: updateError.code === '23505' ? 'Mã số thuế này đã có hồ sơ công ty.' : 'Không lưu được.' }
    if (!data?.length) return { ok: false, message: 'Không tìm thấy công ty hoặc bạn không có quyền sửa.' }
    await audit(actor, 'customer.account.update', 'crm_account', id)
    refresh()
    return { ok: true, message: 'Đã lưu thông tin công ty.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Có lỗi xảy ra.' }
  }
}

export type ContactInput = { fullName: string; phone: string; email: string; jobTitle: string; isPrimary: boolean; note: string }

function readContact(input: ContactInput): { fields?: Record<string, unknown>; error?: string } {
  const fullName = clean(input.fullName, 160)
  const phone = clean(input.phone, 40)
  const email = clean(input.email, 254)
  if (!fullName) return { error: 'Vui lòng nhập họ tên người liên hệ.' }
  if (!phone && !email) return { error: 'Cần ít nhất số điện thoại hoặc email.' }
  if (phone && phone.replace(/\D/g, '').length < 9) return { error: 'Số điện thoại chưa đúng.' }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Email chưa đúng.' }
  return { fields: { full_name: fullName, phone: orNull(phone), email: orNull(email), job_title: orNull(clean(input.jobTitle, 120)), is_primary: Boolean(input.isPrimary), note: orNull(clean(input.note, 2000)) } }
}

/** Thêm người liên hệ cho công ty. "Liên hệ chính" is unique per company: the others are unticked. */
export async function addContactAction(accountId: string, input: ContactInput): Promise<CustomerActionResult> {
  try {
    if (!UUID.test(accountId)) return { ok: false, message: 'Mã công ty không hợp lệ.' }
    const actor = await actorWithAccess()
    if (!actor) return NO_PERMISSION
    if (!actor.organizationId) return { ok: false, message: 'Tài khoản chưa gắn với công ty.' }
    const { fields, error } = readContact(input)
    if (error || !fields) return { ok: false, message: error ?? 'Dữ liệu không hợp lệ.' }
    const client = await leadClient()
    const { data, error: insertError } = await client
      .from('crm_contacts')
      .insert({ ...fields, account_id: accountId, organization_id: actor.organizationId, website_id: cmsWebsiteId(), created_by: actor.userId })
      .select('id')
      .single()
    if (insertError || !data) return { ok: false, message: 'Không thêm được người liên hệ. Có thể bạn không được xem công ty này.' }
    const id = String((data as { id: string }).id)
    if (fields.is_primary) await client.from('crm_contacts').update({ is_primary: false }).eq('account_id', accountId).neq('id', id)
    await audit(actor, 'customer.contact.create', 'crm_contact', id)
    refresh()
    return { ok: true, id, message: 'Đã thêm người liên hệ.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Có lỗi xảy ra.' }
  }
}

export async function updateContactAction(id: string, input: ContactInput): Promise<CustomerActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã hồ sơ không hợp lệ.' }
    const actor = await actorWithAccess()
    if (!actor) return NO_PERMISSION
    const { fields, error } = readContact(input)
    if (error || !fields) return { ok: false, message: error ?? 'Dữ liệu không hợp lệ.' }
    const client = await leadClient()
    const { data, error: updateError } = await client.from('crm_contacts').update(fields).eq('id', id).select('id, account_id')
    if (updateError) return { ok: false, message: 'Không lưu được.' }
    if (!data?.length) return { ok: false, message: 'Không tìm thấy người liên hệ hoặc bạn không có quyền sửa.' }
    const accountId = (data[0] as { account_id: string | null }).account_id
    if (fields.is_primary && accountId) await client.from('crm_contacts').update({ is_primary: false }).eq('account_id', accountId).neq('id', id)
    await audit(actor, 'customer.contact.update', 'crm_contact', id)
    refresh()
    return { ok: true, message: 'Đã lưu người liên hệ.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Có lỗi xảy ra.' }
  }
}

/** Đưa một khách cá nhân vào công ty (or out of it with null); their requests follow. */
export async function setContactAccountAction(contactId: string, accountId: string | null): Promise<CustomerActionResult> {
  try {
    if (!UUID.test(contactId) || (accountId !== null && !UUID.test(accountId))) return { ok: false, message: 'Mã hồ sơ không hợp lệ.' }
    const actor = await actorWithAccess()
    if (!actor) return NO_PERMISSION
    const client = await leadClient()
    const { data, error } = await client.from('crm_contacts').update({ account_id: accountId, ...(accountId ? {} : { is_primary: false }) }).eq('id', contactId).select('id')
    if (error) return { ok: false, message: /công ty/.test(error.message) ? error.message : 'Không lưu được.' }
    if (!data?.length) return { ok: false, message: 'Không tìm thấy người liên hệ hoặc bạn không có quyền sửa.' }
    // Requests of this person this viewer can see follow them (RLS limits the update).
    await client.from('form_submissions').update({ account_id: accountId }).eq('contact_id', contactId)
    await audit(actor, accountId ? 'customer.contact.link_account' : 'customer.contact.unlink_account', 'crm_contact', contactId)
    refresh()
    return { ok: true, message: accountId ? 'Đã đưa vào công ty.' : 'Đã tách khỏi công ty.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Có lỗi xảy ra.' }
  }
}

/**
 * Gắn yêu cầu tư vấn vào công ty (null = bỏ gắn). The person who sent it is
 * put under the same company when they are not in one yet.
 */
export async function linkLeadToAccount(leadId: string, accountId: string | null): Promise<CustomerActionResult> {
  try {
    if (!UUID.test(leadId) || (accountId !== null && !UUID.test(accountId))) return { ok: false, message: 'Mã không hợp lệ.' }
    const actor = await actorWithAccess()
    if (!actor) return NO_PERMISSION
    const client = await leadClient()
    const { data, error } = await client.from('form_submissions').update({ account_id: accountId }).eq('id', leadId).eq('website_id', cmsWebsiteId()).select('id, contact_id')
    if (error) return { ok: false, message: /công ty/.test(error.message) ? error.message : 'Không gắn được.' }
    if (!data?.length) return { ok: false, message: 'Không tìm thấy yêu cầu hoặc bạn không có quyền sửa.' }
    const contactId = (data[0] as { contact_id: string | null }).contact_id
    if (accountId && contactId) await client.from('crm_contacts').update({ account_id: accountId }).eq('id', contactId).is('account_id', null)
    await audit(actor, accountId ? 'lead.account.link' : 'lead.account.unlink', 'form_submission', leadId)
    refresh()
    return { ok: true, message: accountId ? 'Đã gắn khách vào công ty.' : 'Đã bỏ gắn công ty.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Có lỗi xảy ra.' }
  }
}
