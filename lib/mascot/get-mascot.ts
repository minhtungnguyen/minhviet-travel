import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { mascotContentSeed, type MascotContent } from '@/lib/mascot/mascot-content'

/** Mascot content published in Admin, else the seed. Never throws. */
export async function getMascotContent(): Promise<MascotContent> {
  try {
    return (await getCmsPageContent('tro-ly-phuong')) as MascotContent
  } catch (error) {
    console.error('[mascot] Không đọc được Trợ lý Phượng từ CMS, dùng mặc định.', error)
    return mascotContentSeed
  }
}
