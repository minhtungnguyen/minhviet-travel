import 'server-only'
import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { CONTENT_BASE_PATH } from '@/constants/content'
import { SERVICE_TOPIC_BLOCK_PATHS } from '@/lib/content/service-topic-routes'

/** Pages to refresh after an article is saved, published or taken down (Admin and Telegram). */
export function revalidateNews(slug?: string) {
  expirePublicData('content')
  revalidatePath(CONTENT_BASE_PATH, 'layout')
  if (slug) revalidatePath(`${CONTENT_BASE_PATH}/${slug}`)
  revalidatePath('/')
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/tin-tuc', 'layout')
  revalidatePath('/kham-pha-hai-phong')
  // Service pages that show a "bài viết theo dịch vụ" block (lib/content/service-topic-routes.ts).
  for (const path of SERVICE_TOPIC_BLOCK_PATHS) revalidatePath(path)
}
