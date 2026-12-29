/** Public address of a Library photo (Supabase Storage, bucket media-public). */
export function publicMediaUrl(storagePath: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/${storagePath.split('/').map(encodeURIComponent).join('/')}`
}
