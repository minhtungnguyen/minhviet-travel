'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { TrashService } from '@/lib/trash/service'
import type { TrashKind } from '@/lib/trash/kinds'

export type RestoreActionResult =
  | { ok: true; message: string; editHref: string }
  | { ok: false; message: string; taken?: { label: string; suggestion: string } }

/** `newValue`: the new address or name, when the old one is used by another item now. */
export async function restoreFromTrashAction(kind: TrashKind, id: string, newValue: string | null): Promise<RestoreActionResult> {
  try {
    const actor = await resolveActor()
    const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
    const result = await new TrashService(client, recordAuditLog).restore(actor, kind, id, newValue, newRequestId())
    if (!result.ok) {
      return {
        ok: false,
        message: `${result.label} "${result.value}" đang được mục khác dùng. Đặt ${result.label.toLowerCase()} mới rồi khôi phục.`,
        taken: { label: result.label, suggestion: result.suggestion },
      }
    }
    // Restored items are drafts or switched off, so no public page changes: only the Admin lists do.
    revalidatePath('/admin', 'layout')
    return {
      ok: true,
      message: result.status === 'already_live' ? 'Mục này đã được khôi phục trước đó.' : `Đã khôi phục, trạng thái: ${result.info.restoredAs}.`,
      editHref: result.info.editHref(id),
    }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
