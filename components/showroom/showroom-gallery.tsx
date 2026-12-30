import { SafeImage as Image } from '@/components/showroom/safe-image'
import { PhotoCountButton, PhotoGallery, PhotoTrigger } from '@/components/media/photo-gallery'
import { sideTileClass } from '@/lib/media/mosaic'
import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'

/** Large cover + up to four photos; all of them open full screen. Stand-in photos carry an "Ảnh minh họa" tag. */
export function ShowroomGallery({ images, name }: { images: ShowroomItem['gallery']; name: string }) {
  if (images.length === 0) return null
  const photos = images.map((image) => ({
    src: image.src,
    alt: image.alt || name,
    caption: [image.alt.startsWith(name) ? '' : image.alt, image.illustrative ? 'ảnh minh họa khu vực' : image.credit].filter(Boolean).join(' · '),
  }))
  const [cover, ...rest] = photos
  const side = rest.slice(0, 4)
  const anyIllustrative = images.some((image) => image.illustrative)
  return (
    <div>
      <PhotoGallery photos={photos} title={name}>
        <div className="relative grid h-[260px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl sm:h-[420px] sm:gap-3">
          <PhotoTrigger index={0} label={cover.alt} className={`col-span-4 row-span-2 bg-mv-mist-blue ${side.length > 0 ? 'sm:col-span-2' : ''}`}>
            <Image src={cover.src} alt={cover.alt} fill priority sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
          </PhotoTrigger>
          {side.map((image, i) => (
            <PhotoTrigger key={image.src} index={i + 1} label={image.alt} className={`hidden bg-mv-mist-blue sm:block ${sideTileClass(i, side.length)}`}>
              <Image src={image.src} alt={image.alt} fill sizes="25vw" className="object-cover" />
            </PhotoTrigger>
          ))}
          <PhotoCountButton />
        </div>
      </PhotoGallery>
      {anyIllustrative ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Ảnh minh họa khu vực. Ảnh chính thức của {name} đang được cập nhật.
        </p>
      ) : (
        images[0].credit && <p className="mt-2 text-xs text-muted-foreground">{images[0].credit}</p>
      )}
    </div>
  )
}
