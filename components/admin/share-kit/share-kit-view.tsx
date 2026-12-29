import Link from 'next/link'
import { CreateShareKitForm } from '@/components/admin/share-kit/create-share-kit-form'
import { ShareKitPostCard } from '@/components/admin/share-kit/share-kit-post-card'
import type { ShareKitPost } from '@/app/admin/chia-se/load'
import type { ShareSourceOption } from '@/lib/share-kit/sources'
import type { PostCodeLines } from '@/lib/share-kit/post-code'
import type { ShareFormContentType, ShareStatus } from '@/lib/share-kit/share-kit'
import { cn } from '@/lib/utils'

export const SHARE_TABS = [
  { key: 'cho-duyet', label: 'Chờ duyệt', statuses: ['pending'] },
  { key: 'cho-dang', label: 'Đã duyệt, chờ đăng', statuses: ['approved'] },
  { key: 'dang-soan', label: 'Nháp & bị trả lại', statuses: ['draft', 'rejected'] },
  { key: 'da-dang', label: 'Đã đăng', statuses: ['shared'] },
  { key: 'luu-tru', label: 'Lưu trữ', statuses: ['archived'] },
] as const satisfies readonly { key: string; label: string; statuses: readonly ShareStatus[] }[]
export type ShareTab = (typeof SHARE_TABS)[number]['key']
export const parseShareTab = (v: unknown, fallback: ShareTab): ShareTab => (SHARE_TABS.some((t) => t.key === v) ? (v as ShareTab) : fallback)

type Props = {
  ready: boolean
  /** Migration 0056 applied: show "Giờ hẹn đăng". */
  scheduleReady?: boolean
  posts: ShareKitPost[]
  names: Record<string, string>
  tab: ShareTab
  sources: Record<ShareFormContentType, ShareSourceOption[]>
  /** CMS sentence that carries the post code, per content type. */
  codeLines: PostCodeLines
  actor: { userId: string; canCreate: boolean; canApprove: boolean; isSuperAdmin: boolean }
}

export function ShareKitView({ ready, scheduleReady = false, posts, names, tab, sources, codeLines, actor }: Props) {
  const current = SHARE_TABS.find((t) => t.key === tab)!
  const shown = posts.filter((p) => (current.statuses as readonly ShareStatus[]).includes(p.status))
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Chia sẻ mạng xã hội</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Chọn một bài tin, tour ghép hoặc ưu đãi đang hiển thị trên web. Hệ thống soạn sẵn nội dung cho Facebook, Zalo và TikTok, kèm hashtag và link có gắn mã nguồn (UTM), rồi cắt ảnh đúng cỡ từng kênh. Bài phải được người khác duyệt trước khi sao chép để đăng. Web không tự đăng: nhân viên đăng bằng tài khoản của công ty, hoặc người duyệt bấm nút &quot;Đăng lên Fanpage&quot; trong Telegram khi Fanpage đã được nối. Mẫu nội dung và hashtag sửa ở{' '}
          <Link href="/admin/noi-dung" className="font-semibold text-mv-journey-blue hover:underline">
            Nội dung trang → Chia sẻ mạng xã hội
          </Link>
          .
        </p>
      </div>

      {!ready ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Bộ chia sẻ chưa được bật trên cơ sở dữ liệu này (cần chạy migration 0040, policies 0025 và seed 0040). Sau khi chủ web nhắn &quot;deploy&quot;, trang này sẽ hoạt động.
        </p>
      ) : (
        <>
          {actor.canCreate && <CreateShareKitForm sources={sources} />}
          <nav className="flex flex-wrap gap-2" aria-label="Trạng thái bài">
            {SHARE_TABS.map((t) => {
              const count = posts.filter((p) => (t.statuses as readonly ShareStatus[]).includes(p.status)).length
              return (
                <Link
                  key={t.key}
                  href={`/admin/chia-se?tab=${t.key}`}
                  className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', t.key === tab ? 'bg-mv-journey-blue text-white ring-mv-journey-blue' : 'bg-card text-foreground ring-border hover:bg-secondary')}
                >
                  {t.label} ({count})
                </Link>
              )
            })}
          </nav>
          {shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Không có bài nào ở mục này.</p>
          ) : (
            <ul className="space-y-4">
              {shown.map((p) => (
                <ShareKitPostCard key={`${p.id}-${p.updatedAt}`} post={p} names={names} actor={actor} codeLines={codeLines} scheduleReady={scheduleReady} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
