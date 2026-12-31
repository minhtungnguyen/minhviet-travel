import 'server-only'

const MAX_BYTES = 10 * 1024 * 1024
const FETCH_TIMEOUT_MS = 60_000

const NO_ACCESS = 'Không có quyền xem bảng. Nhà cung cấp có thể đã tắt chia sẻ bằng link hoặc đổi link.'
/** Excel trên SharePoint / OneDrive, chia sẻ bằng link: "https://<công ty>.sharepoint.com/:x:/g/...". Must match the check in migration 0071. */
export const SHAREPOINT_LINK = /^https:\/\/[a-z0-9-]+\.sharepoint\.com\/:x:\/[A-Za-z0-9_/%.-]{10,300}$/

/**
 * Excel on SharePoint. The share link sets a guest cookie and sends the
 * browser on, so each hop is followed here, never to another host.
 */
export async function downloadSharePointFile(link: string): Promise<Buffer> {
  if (!SHAREPOINT_LINK.test(link)) throw new Error('Link SharePoint không đúng.')
  const { host } = new URL(link)
  const cookies = new Map<string, string>()
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS)
  let url = new URL(`${link}?download=1`)
  for (let hop = 0; hop < 6; hop++) {
    let res: Response
    try {
      res = await fetch(url, { cache: 'no-store', redirect: 'manual', signal, headers: { cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') } })
    } catch {
      throw new Error('Không tải được bảng từ SharePoint.')
    }
    for (const c of res.headers.getSetCookie()) {
      const [, name, value] = /^([^=;]+)=([^;]*)/.exec(c) ?? []
      if (name) cookies.set(name, value)
    }
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
    if (!next) return readFile(res, 'SharePoint')
    url = new URL(next, url)
    // Anywhere else is Microsoft's sign-in page.
    if (url.host !== host || url.protocol !== 'https:') throw new Error(NO_ACCESS)
  }
  throw new Error(NO_ACCESS)
}

/** Downloads the sheet the way "Tệp → Tải xuống → .xlsx" does. Read only: works for any sheet shared by link. */
export async function downloadSheetFile(sheetId: string): Promise<Buffer> {
  let res: Response
  try {
    res = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`, { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  } catch {
    throw new Error('Không tải được bảng từ Google.')
  }
  return readFile(res, 'Google')
}

/** A Google Doc shared by link, as the phone page shows it. Read only. */
export async function downloadDocHtml(docId: string): Promise<string> {
  let res: Response
  let html: string
  try {
    res = await fetch(`https://docs.google.com/document/d/${docId}/mobilebasic`, { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    // A private file ends on Google's sign-in page.
    if ([401, 403, 404].includes(res.status) || (res.url && new URL(res.url).host !== 'docs.google.com')) throw new Error(NO_ACCESS)
    html = res.ok ? await res.text() : ''
  } catch (e) {
    throw e instanceof Error && e.message === NO_ACCESS ? e : new Error('Không tải được danh sách từ Google.')
  }
  if (!res.ok) throw new Error(`Google trả lỗi ${res.status} khi tải danh sách.`)
  if (html.length > MAX_BYTES) throw new Error('Danh sách lớn hơn 10 MB.')
  return html
}

async function readFile(res: Response, from: string): Promise<Buffer> {
  if ([401, 403, 404].includes(res.status)) throw new Error(NO_ACCESS)
  if (!res.ok) throw new Error(`${from} trả lỗi ${res.status} khi tải bảng.`)
  if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('Bảng lớn hơn 10 MB.')
  let data: Buffer
  try {
    data = Buffer.from(await res.arrayBuffer())
  } catch {
    throw new Error(`Tải bảng từ ${from} bị ngắt giữa chừng.`)
  }
  if (data.length > MAX_BYTES) throw new Error('Bảng lớn hơn 10 MB.')
  // A private sheet answers 200 with a sign-in page.
  if (data.subarray(0, 2).toString('latin1') !== 'PK') throw new Error(NO_ACCESS)
  return data
}
