import { SafeImage as Image } from '@/components/showroom/safe-image'
import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'

/** Large cover + up to four thumbnails. Stand-in photos carry an "Ảnh minh họa" tag. */
export function ShowroomGallery({ images, name }: { images: ShowroomItem['gallery']; name: string }) {
  if (images.length === 0) return null
  const [cover, ...rest] = images
  const anyIllustrative = images.some((image) => image.illustrative)
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <figure className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-mv-mist-blue sm:row-span-2 sm:aspect-auto sm:min-h-[360px]">
          <Image src={cover.src} alt={cover.alt || name} fill priority sizes="(min-width: 1024px) 50vw, 92vw" className="object-cover" />
        </figure>
        {rest.slice(0, 2).map((image) => (
          <figure key={image.src} className="relative hidden aspect-[16/10] overflow-hidden rounded-2xl bg-mv-mist-blue sm:block">
            <Image src={image.src} alt={image.alt} fill sizes="25vw" className="object-cover" />
          </figure>
        ))}
      </div>
      {anyIllustrative ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Ảnh minh họa khu vực. Ảnh chính thức của {name} đang được cập nhật.
        </p>
      ) : (
        cover.credit && <p className="mt-2 text-xs text-muted-foreground">{cover.credit}</p>
      )}
    </div>
  )
}
