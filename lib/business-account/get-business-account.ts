import 'server-only'
import { getCmsPageContent } from '@/lib/cms/page-content'
import type { BusinessAccountContent } from '@/lib/business-account/business-account-content'

export async function getBusinessAccountContent(): Promise<BusinessAccountContent> {
  return (await getCmsPageContent('tai-khoan-doanh-nghiep')) as BusinessAccountContent
}
