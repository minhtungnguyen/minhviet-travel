import { Check, ShieldAlert, X } from 'lucide-react'
import type { AccessGroup } from '@/lib/admin/permission-catalog'
import type { AccountStatus } from '@/modules/access-control/domain/types'

/** "Được làm gì / Không được làm gì", grouped by area, computed from the person's roles. */
export function StaffAccessView({
  groups,
  roleNames,
  status,
}: {
  groups: AccessGroup[]
  roleNames: string[]
  status: AccountStatus
}) {
  const blocked = status === 'SUSPENDED' || status === 'DISABLED' || status === 'TERMINATED'
  const total = groups.reduce((n, g) => n + g.allowed.length, 0)

  return (
    <div className="space-y-4">
      <div className={`rounded-xl p-4 text-sm ${blocked ? 'bg-rose-50 text-rose-900' : 'bg-secondary/50 text-foreground'}`}>
        {blocked ? (
          <strong>Tài khoản đang bị khóa: hiện không làm được gì. Danh sách dưới là quyền sẽ có lại nếu mở khóa.</strong>
        ) : (
          <>
            Từ {roleNames.length ? <strong>{roleNames.join(', ')}</strong> : 'không vai trò nào'}: được làm <strong>{total}</strong> việc.
            Quyền được kiểm tra ở máy chủ và cơ sở dữ liệu, không chỉ ẩn nút.
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g.area} className="rounded-xl border border-border bg-card p-4">
            <h3 className="mb-3 flex items-center justify-between font-semibold">
              {g.label}
              <span className="text-xs font-medium text-muted-foreground">
                {g.allowed.length}/{g.allowed.length + g.denied.length}
              </span>
            </h3>
            <ul className="space-y-1.5 text-sm">
              {g.allowed.map((l) => (
                <li key={l.key} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <span>
                    {l.label}
                    {l.sensitive && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-700">
                        <ShieldAlert className="size-3" /> nhạy cảm
                      </span>
                    )}
                  </span>
                </li>
              ))}
              {g.denied.map((l) => (
                <li key={l.key} className="flex items-start gap-2 text-muted-foreground/80">
                  <X className="mt-0.5 size-4 shrink-0" />
                  <span className="line-through decoration-muted-foreground/30">{l.label}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
