'use server'

import { unstable_cache, updateTag } from 'next/cache'
import { z } from 'zod'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { prepareSource } from '@/lib/ai-import/extract'
import { lightenOfficeFile } from '@/lib/ai-import/strip-media'
import { downloadDriveFile } from '@/lib/google-sheets/drive-file'
import { driveFileOf, type DriveFile } from '@/lib/google-sheets/drive-link'
import { readFileFacts, type FileFacts } from '@/lib/supplier-sheets/file-facts'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'

export type FileReading = { link: string; facts?: FileFacts; error?: string }

/** The page asks a few files at a time, so staff see them come in and no request runs into the server's time limit. */
const MAX_LINKS = 3
const input = z.object({ priceSheetId: z.string().uuid(), links: z.array(z.string().max(1000)).min(1).max(MAX_LINKS), again: z.boolean().default(false) })

const tagOf = (drive: DriveFile) => `drive-file-facts:${drive.id}`

/** Only the facts are kept, not the file. A failure throws, so it is not kept and the next opening tries again. */
const factsOf = (drive: DriveFile) =>
  unstable_cache(
    async (): Promise<FileFacts> => {
      const downloaded = await downloadDriveFile(drive)
      const light = await lightenOfficeFile(new File([new Uint8Array(downloaded.data)], downloaded.name, { type: downloaded.mime }))
      const { text } = await prepareSource(light.removed ? { ...downloaded, data: Buffer.from(await light.file.arrayBuffer()) } : downloaded)
      if (!text.trim()) throw new Error('File chỉ có ảnh, không có chữ để so.')
      return readFileFacts(text)
    },
    ['drive-file-facts-1', drive.type, drive.id],
    { revalidate: 12 * 3600, tags: [tagOf(drive)] },
  )()

/** Reads flights, prices and day headlines out of the programme files of one supplier's table. No AI, nothing is written. */
export async function compareFilesAction(supplierId: string, raw: unknown): Promise<{ ok: true; files: FileReading[] } | { ok: false; message: string }> {
  const parsed = input.safeParse(raw)
  if (!parsed.success) return { ok: false, message: 'Dữ liệu chưa hợp lệ.' }
  const { priceSheetId, links, again } = parsed.data
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'group_tour.cost.read')) return { ok: false, message: 'Bạn chưa được xem bảng của nhà cung cấp.' }
    // The links must stand in this supplier's own table.
    const sheet = (await new PriceSheetStore(await getServerSupabaseClient()).list({ supplierId }))?.find((s) => s.id === priceSheetId)
    const known = new Set((sheet?.programs ?? []).flatMap((p) => p.links))
    const files = await Promise.all(
      links.map(async (link): Promise<FileReading> => {
        const drive = driveFileOf(link)
        if (!known.has(link)) return { link, error: 'File này không còn trong bảng. Tải lại trang.' }
        if (!drive) return { link, error: 'Không phải file trên Google Drive, hãy mở xem bằng tay.' }
        if (again) updateTag(tagOf(drive))
        return factsOf(drive).then((facts) => ({ link, facts }), (error: unknown) => ({ link, error: error instanceof Error ? error.message : 'Không đọc được file.' }))
      }),
    )
    return { ok: true, files }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
