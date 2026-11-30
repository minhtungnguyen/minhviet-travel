import Link from 'next/link'
import { FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getCmsPageContent } from '@/lib/cms/page-content'

/**
 * "Xem Hồ Sơ Năng Lực": opens the web version of the company profile
 * (/ho-so-nang-luc). The button text is edited in Admin → Nội dung trang →
 * Hồ sơ năng lực → Nút "Xem Hồ Sơ Năng Lực". The PDF download, when a
 * public file is set in Admin → Cài đặt → Công ty, lives on that page.
 */
export async function CapabilityProfileButton({
  variant = 'default',
  className,
}: {
  variant?: 'default' | 'outline'
  className?: string
}) {
  const { entryButton } = await getCmsPageContent('ho-so-nang-luc')
  return (
    <Button variant={variant} size="default" className={className} render={<Link href="/ho-so-nang-luc" />}>
      <FileText className="size-4" aria-hidden /> {entryButton.label}
    </Button>
  )
}
