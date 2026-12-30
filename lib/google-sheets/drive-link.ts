/** A programme file on Google Drive, as suppliers link it from their sheet. Client-safe. */
export type DriveFile = { id: string; type: 'document' | 'spreadsheets' | 'presentation' | 'file' }

const ID = '([A-Za-z0-9_-]{15,120})'
const DOCS = new RegExp(`^/(?:a/[^/]+/)?(document|spreadsheets|presentation)/(?:u/\\d+/)?d/${ID}(?:/|$)`)
const DRIVE = new RegExp(`^/(?:a/[^/]+/)?file/(?:u/\\d+/)?d/${ID}(?:/|$)`)

/** null = not a single Drive file (a folder, another site): only a person can open it. */
export function driveFileOf(link: string): DriveFile | null {
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (url.hostname === 'docs.google.com') {
    const [, type, id] = DOCS.exec(url.pathname) ?? []
    return id ? { id, type: type as DriveFile['type'] } : null
  }
  if (url.hostname !== 'drive.google.com') return null
  const id = DRIVE.exec(url.pathname)?.[1] ?? (/^\/(open|uc)$/.test(url.pathname) ? new RegExp(`^${ID}$`).exec(url.searchParams.get('id') ?? '')?.[1] : undefined)
  return id ? { id, type: 'file' } : null
}
