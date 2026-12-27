import 'server-only'
import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'

/** Public pages are ISR: refresh them right away instead of waiting for `revalidate`. */
export function revalidatePublicTours() {
  expirePublicData('group-tours')
  revalidatePath('/', 'page')
  revalidatePath('/tour-ghep-quoc-te', 'layout')
  revalidatePath('/tour-ghep-trong-nuoc', 'layout')
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/tour-ghep')
}
