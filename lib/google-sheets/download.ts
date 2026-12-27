import 'server-only'

const MAX_BYTES = 10 * 1024 * 1024
const FETCH_TIMEOUT_MS = 60_000

/** Downloads the sheet the way "Tệp → Tải xuống → .xlsx" does. Read only: works for any sheet shared by link. */
export async function downloadSheetFile(sheetId: string): Promise<Buffer> {
  let res: Response
  try {
    res = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`, { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  } catch {
    throw new Error('Không tải được bảng từ Google.')
  }
  if ([401, 403, 404].includes(res.status)) throw new Error('Không có quyền xem bảng. Nhà cung cấp có thể đã tắt chia sẻ bằng link hoặc đổi link.')
  if (!res.ok) throw new Error(`Google trả lỗi ${res.status} khi tải bảng.`)
  if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('Bảng lớn hơn 10 MB.')
  let data: Buffer
  try {
    data = Buffer.from(await res.arrayBuffer())
  } catch {
    throw new Error('Tải bảng từ Google bị ngắt giữa chừng.')
  }
  if (data.length > MAX_BYTES) throw new Error('Bảng lớn hơn 10 MB.')
  // A private sheet answers 200 with a sign-in page.
  if (data.subarray(0, 2).toString('latin1') !== 'PK') throw new Error('Không có quyền xem bảng. Nhà cung cấp có thể đã tắt chia sẻ bằng link hoặc đổi link.')
  return data
}
