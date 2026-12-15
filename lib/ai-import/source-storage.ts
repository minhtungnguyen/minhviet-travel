import { createHash } from 'node:crypto'

/**
 * Where AI Import keeps the original supplier files (owner 15/12/2026, câu 14):
 * the locked bucket `supplier-private` (migration 0054), which no signed-in
 * role can open directly. Before 15/12 they were in `media-private`, which
 * every Media Library role can read (CTV nội dung included).
 *
 * Paths stay the same (`ai-import/<job>/<nn>-<name>`); only the bucket moves.
 * Reading tries the new bucket first, then the old one, so jobs keep working
 * before, during and after the move. Writing falls back to the old bucket only
 * while the new one does not exist yet (SQL 0054 not run).
 */
export const AI_IMPORT_BUCKET = 'supplier-private'
export const AI_IMPORT_LEGACY_BUCKET = 'media-private'
export const AI_IMPORT_PREFIX = 'ai-import'

type StorageError = { message?: string; statusCode?: string | number; status?: number } | null
type Bucket = {
  upload(path: string, data: Buffer | Blob, options?: { contentType?: string; upsert?: boolean }): Promise<{ error: StorageError }>
  download(path: string): Promise<{ data: Blob | null; error: StorageError }>
  createSignedUrl(path: string, seconds: number): Promise<{ data: { signedUrl: string } | null; error: StorageError }>
  remove(paths: string[]): Promise<{ error: StorageError }>
}
export type StorageLike = { from(bucket: string): Bucket }

export const isMissingBucket = (error: StorageError) =>
  Boolean(error && /bucket not found|bucket.*does not exist/i.test(error.message ?? ''))

export async function uploadSource(storage: StorageLike, path: string, data: Buffer, contentType: string) {
  const options = { contentType: contentType || 'application/octet-stream', upsert: true }
  const { error } = await storage.from(AI_IMPORT_BUCKET).upload(path, data, options)
  if (!error) return AI_IMPORT_BUCKET
  if (!isMissingBucket(error)) throw new Error(error.message ?? 'upload failed')
  const legacy = await storage.from(AI_IMPORT_LEGACY_BUCKET).upload(path, data, options)
  if (legacy.error) throw new Error(legacy.error.message ?? 'upload failed')
  return AI_IMPORT_LEGACY_BUCKET
}

export async function downloadSource(storage: StorageLike, path: string): Promise<Blob | null> {
  for (const bucket of [AI_IMPORT_BUCKET, AI_IMPORT_LEGACY_BUCKET]) {
    const { data, error } = await storage.from(bucket).download(path)
    if (data && !error) return data
  }
  return null
}

/** Signed link that only works for a few minutes; tries the new bucket first. */
export async function signSource(storage: StorageLike, path: string, seconds: number): Promise<string | null> {
  for (const bucket of [AI_IMPORT_BUCKET, AI_IMPORT_LEGACY_BUCKET]) {
    // Storage answers "Object not found" for a path that is not in this bucket.
    const { data, error } = await storage.from(bucket).createSignedUrl(path, seconds)
    if (data && !error) return data.signedUrl
  }
  return null
}

const sha256 = async (blob: Blob) => createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex')

export type MoveReport = { moved: string[]; skipped: string[]; failed: { path: string; reason: string }[] }

/**
 * Câu 14 (owner "có", 15/12): copy every AI Import file from media-private to
 * supplier-private, check size + sha256 of the copy, and only then delete the
 * old file. Safe to run again: a file already copied with the same content is
 * just removed from the old bucket.
 */
export async function moveLegacySources(storage: StorageLike, listPaths: () => Promise<string[]>): Promise<MoveReport> {
  const report: MoveReport = { moved: [], skipped: [], failed: [] }
  for (const path of await listPaths()) {
    const old = await storage.from(AI_IMPORT_LEGACY_BUCKET).download(path)
    if (!old.data) {
      report.skipped.push(path)
      continue
    }
    const oldHash = await sha256(old.data)
    const up = await storage.from(AI_IMPORT_BUCKET).upload(path, Buffer.from(await old.data.arrayBuffer()), {
      contentType: old.data.type || 'application/octet-stream',
      upsert: true,
    })
    if (up.error) {
      report.failed.push({ path, reason: up.error.message ?? 'upload' })
      continue
    }
    const copy = await storage.from(AI_IMPORT_BUCKET).download(path)
    if (!copy.data || copy.data.size !== old.data.size || (await sha256(copy.data)) !== oldHash) {
      report.failed.push({ path, reason: 'bản sao không khớp, giữ nguyên file cũ' })
      continue
    }
    const removed = await storage.from(AI_IMPORT_LEGACY_BUCKET).remove([path])
    if (removed.error) {
      report.failed.push({ path, reason: `đã sao chép nhưng chưa xóa được bản cũ: ${removed.error.message ?? ''}` })
      continue
    }
    report.moved.push(path)
  }
  return report
}
