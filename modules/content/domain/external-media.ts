/**
 * Links to video and radio hosted elsewhere (article blocks `video`,
 * `audio`). Media files are never stored on our side: Supabase bandwidth is
 * limited, so video lives on YouTube and radio on the station's site.
 */

export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

export type YouTubeRef = { videoId: string; start?: number; vertical?: true }

function toUrl(input: string): URL | null {
  try {
    const url = new URL(input.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

/** "90", "90s", "1m30s", "1h2m3s" → seconds. */
function parseStart(value: string | null): number | undefined {
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(value ?? '')
  if (!m) return undefined
  const seconds = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return seconds > 0 && seconds <= 86400 ? seconds : undefined
}

/** Watch, share (youtu.be), Shorts, live and embed links. Null for channels, playlists and other sites. */
export function parseYouTubeUrl(input: string): YouTubeRef | null {
  const url = toUrl(input)
  if (!url) return null
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')
  const path = url.pathname.split('/').filter(Boolean)
  let videoId: string | null | undefined
  if (host === 'youtu.be') videoId = path[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    videoId = path[0] === 'watch' ? url.searchParams.get('v') : ['shorts', 'live', 'embed'].includes(path[0] ?? '') ? path[1] : null
  }
  if (!videoId || !YOUTUBE_ID.test(videoId)) return null
  const start = parseStart(url.searchParams.get('t') ?? url.searchParams.get('start'))
  return { videoId, ...(start ? { start } : {}), ...(path[0] === 'shorts' ? { vertical: true as const } : {}) }
}

export function youTubeWatchUrl({ videoId, start }: { videoId: string; start?: number }): string {
  return `https://www.youtube.com/watch?v=${videoId}${start ? `&t=${start}s` : ''}`
}

/**
 * True when the browser can play the link inside our page: a direct audio
 * file over https (http is blocked on an https page, and .m3u8 live streams
 * do not play in every browser). Anything else opens on the station's page.
 */
export function isPlayableAudioUrl(input: string): boolean {
  const url = toUrl(input)
  return url?.protocol === 'https:' && /\.(mp3|m4a|aac|ogg|oga|opus|wav)$/i.test(url.pathname)
}

/** Files on our own Supabase storage: refused for audio, every listen would use our bandwidth. */
export function isSupabaseUrl(input: string): boolean {
  return /(^|\.)supabase\.(co|in)$/i.test(toUrl(input)?.hostname ?? '')
}

/** "2026-12-28" → "28/12/2026". */
export function formatCalendarDate(date: string): string {
  return date.split('-').reverse().join('/')
}
