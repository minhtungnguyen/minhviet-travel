import { displayAlt, looksLikeFileName } from '@/lib/showroom/image-alt'

export type ViewerPhoto = { src: string; alt: string; caption?: string; fallbackSrc?: string }

/** Photos for the full-screen viewer. A caption is shown only when a person wrote one, never a file name. */
export function viewerPhotos(images: { src: string; alt?: string | null; caption?: string; fallbackSrc?: string }[], title: string): ViewerPhoto[] {
  return images.map((image, i) => ({
    src: image.src,
    ...(image.fallbackSrc ? { fallbackSrc: image.fallbackSrc } : {}),
    alt: displayAlt(image.alt, title, i),
    caption: image.caption || (looksLikeFileName(image.alt) || image.alt!.startsWith(`${title} – ảnh `) ? undefined : image.alt!),
  }))
}
