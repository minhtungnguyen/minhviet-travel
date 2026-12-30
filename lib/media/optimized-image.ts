import { getImageProps } from 'next/image'
import { SITE_URL } from '@/constants/seo'
import { libraryStoragePath } from '@/lib/media/library-url'

/** A photo in our own public Media Library, by either of its addresses (lib/media/library-url.ts). */
export function isLibraryImage(src: string | null | undefined): src is string {
  return libraryStoragePath(src) !== null && !/\.svg$/i.test(src ?? '')
}

/**
 * Address of a Library photo resized by our own server (/_next/image on the
 * VPS, which keeps the result 31 days), for places that cannot use
 * `<Image>`: plain `<img>`, link previews (og:image), structured data. The
 * original, often several MB, then leaves the store once instead of on every
 * view. A photo narrower than `width` is not enlarged. Everything else (site
 * files, SVG, supplier sites) comes back unchanged, and so does a Library
 * photo while IMAGE_OPTIMIZATION is off.
 *
 * `width` is one of deviceSizes/imageSizes in next.config.mjs.
 */
export function optimizedSrc(src: string, width: 256 | 640 | 828 | 1200 | 1920): string {
  if (!isLibraryImage(src)) return src
  const { props } = getImageProps({ src, alt: '', width, height: width })
  // srcSet = "<url at width> 1x, <url at 2 x width> 2x"
  return props.srcSet?.split(' ')[0] ?? props.src
}

/**
 * One resized file of any photo the site shows with `<Image>` (Library, site
 * files, supplier sites): the full-screen viewer needs the photo's real pixel
 * size, which a srcSet hides. Unchanged while IMAGE_OPTIMIZATION is off.
 */
export function photoFile(src: string, width: 256 | 640 | 1200 | 1920 | 2560): string {
  const { props } = getImageProps({ src, alt: '', width, height: width })
  return props.srcSet?.split(' ')[0] ?? props.src
}

/**
 * Photo for a link preview or structured data. Facebook and Google fetch it
 * again and again (47 times in a day for one 5.4 MB photo, 27/12/2026); 1200
 * px is what Facebook asks for. Crawlers that do not accept WebP get JPEG.
 */
export const shareImage = (src: string) => optimizedSrc(src, 1200)

/** `shareImage` as a full address, for structured data (search engines need the domain). */
export function absoluteShareImage(src: string): string {
  const url = shareImage(src)
  return url.startsWith('http') ? url : `${SITE_URL}${url}`
}
