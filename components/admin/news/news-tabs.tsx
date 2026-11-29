import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { CONTENT_BASE_PATH } from '@/constants/content'
import { cn } from '@/lib/utils'

/** Header + "Bài viết | Chuyên mục" tabs shared by the Admin → Tin tức pages. */
export function NewsAdminHeader({ active, showCategories }: { active: 'articles' | 'categories'; showCategories: boolean }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      className={cn('border-b-2 px-1 pb-2 text-sm font-semibold', on ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
    >
      {label}
    </Link>
  )
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Tin tức</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Bài viết của trang Tin tức &amp; Cẩm nang. Nhân viên viết nháp và gửi duyệt, quản lý duyệt rồi đăng. Ưu đãi được quản lý riêng ở mục Ưu đãi.
          </p>
        </div>
        <a href={CONTENT_BASE_PATH} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          Xem trang Tin tức <ExternalLink className="size-3.5" />
        </a>
      </div>
      <nav className="flex gap-6 border-b border-border">
        {tab('/admin/tin-tuc', 'Bài viết', active === 'articles')}
        {showCategories && tab('/admin/tin-tuc/chuyen-muc', 'Chuyên mục', active === 'categories')}
      </nav>
    </div>
  )
}
