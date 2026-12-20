import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { consentContentSeed, type ConsentContent } from '@/lib/consent/consent-content'

/** Consent bar text published in Admin, else the seed. Never throws. */
export async function getConsentContent(): Promise<ConsentContent> {
  try {
    return (await getCmsPageContent('dong-y-cookie')) as ConsentContent
  } catch (error) {
    console.error('[consent] Không đọc được thanh đồng ý cookie từ CMS, dùng mặc định.', error)
    return consentContentSeed
  }
}
