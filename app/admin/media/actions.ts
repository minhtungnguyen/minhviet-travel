'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { resolveActor } from '@/shared/auth/session'
import { AppError } from '@/shared/errors/app-error'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { MediaService, type RestoreOutcome, type TrashResult } from '@/modules/media/application/media.service'
import type { MediaUsage } from '@/modules/media/application/media-usage'
import { SupabaseMediaRepository } from '@/modules/media/infrastructure/media.repository'
import { findMediaUsages } from '@/modules/media/infrastructure/media-usage-finder'
import { newRequestId } from '@/shared/http/request-id'
import type { MediaAssetUpdateInput } from '@/modules/media/schemas/media.schema'

export type ActionResult = { ok: true } | { ok: false; message: string }

async function getService() {
  const client = await getServerSupabaseClient()
  return new MediaService(new SupabaseMediaRepository(client), client, recordAuditLog, findMediaUsages)
}

function errorMessage(error: unknown): string {
  if (error instanceof AppError && (error.code === 'FORBIDDEN' || error.code === 'WEBSITE_ACCESS_DENIED')) return 'Tài khoản của bạn không có quyền thao tác này.'
  if (error instanceof AppError && error.code === 'UNAUTHENTICATED') return 'Phiên đăng nhập đã hết, hãy đăng nhập lại.'
  return error instanceof Error ? error.message : 'Có lỗi xảy ra.'
}

export async function createFolderAction(name: string, parentFolderId?: string): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    await service.createFolder(actor, { name, parentFolderId }, newRequestId())
    expirePublicData('content')
    revalidatePath('/admin/media')
    return { ok: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}

export async function updateAssetAction(id: string, input: MediaAssetUpdateInput): Promise<ActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    await service.updateAsset(actor, id, input, newRequestId())
    expirePublicData('content')
    revalidatePath('/admin/media')
    return { ok: true }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}

/** Where the photos are used, for the delete dialog (checked again on the server before any delete). */
export async function getAssetUsagesAction(ids: string[]): Promise<{ ok: true; usages: Record<string, MediaUsage[]> } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    return { ok: true, usages: await service.getUsages(actor, ids) }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}

/** Moves photos to the trash; photos still in use are refused and listed. */
export async function trashAssetsAction(ids: string[]): Promise<{ ok: true; results: TrashResult[] } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    const results = await service.trashAssets(actor, ids, newRequestId())
    expirePublicData('content')
    revalidatePath('/admin/media')
    return { ok: true, results }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}

export async function restoreAssetAction(id: string): Promise<{ ok: true; outcome: RestoreOutcome } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    const outcome = await service.restoreAsset(actor, id, newRequestId())
    expirePublicData('content')
    revalidatePath('/admin/media')
    return { ok: true, outcome }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}
