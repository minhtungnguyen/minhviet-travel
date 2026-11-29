import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { CMS_PAGES, type CmsPageKey } from '@/lib/cms/page-registry'
import { loadEditorState, STATUS_LABEL } from '@/app/admin/noi-dung/load'

export const metadata: Metadata = { title: 'Nội dung trang | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminPageContentList() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const keys = Object.keys(CMS_PAGES) as CmsPageKey[]
  const states = await Promise.all(keys.map(async (key) => ({ key, state: await loadEditorState(key).catch(() => null) })))

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Nội dung trang</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sửa chữ và ảnh của từng trang trên web. Trang chưa sửa gì sẽ hiện nội dung gốc.
        </p>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {states.map(({ key, state }) => {
          const def = CMS_PAGES[key]
          const status = state?.latest ? STATUS_LABEL[state.latest.status] : 'Đang dùng nội dung gốc'
          return (
            <li key={key}>
              <Link href={`/admin/noi-dung/${key}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-secondary/40">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{def.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {def.path} · {status}
                    {state && state.editedKeys.length > 0 && ` · ${state.editedKeys.length} phần đã sửa`}
                  </p>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Các trang khác (Giới thiệu, Liên hệ, MICE, Combo, Tour thiết kế…) sẽ được thêm vào danh sách này.</p>
    </div>
  )
}
