'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, X } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { assignRoleAction, revokeRoleAction } from '@/app/admin/users/actions'
import { RolePicker, type RoleOption } from '@/components/admin/staff/role-picker'

export function StaffRolesPanel({
  userProfileId,
  held,
  available,
  isSelf,
  locked,
}: {
  userProfileId: string
  held: RoleOption[]
  available: RoleOption[]
  isSelf: boolean
  locked: boolean
}) {
  const router = useRouter()
  const [toAdd, setToAdd] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function run(fn: () => Promise<{ ok: boolean; message?: string }>) {
    setError(null)
    startTransition(async () => {
      const result = await fn()
      if (!result.ok) setError(result.message ?? 'Có lỗi xảy ra.')
      else {
        setToAdd(new Set())
        router.refresh()
      }
    })
  }

  function addSelected() {
    run(async () => {
      for (const roleId of toAdd) {
        const r = await assignRoleAction(userProfileId, roleId)
        if (!r.ok) return r
      }
      return { ok: true }
    })
  }

  return (
    <div className="space-y-6">
      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Vai trò đang có</h2>
        {held.length === 0 && <p className="text-sm text-muted-foreground">Chưa có vai trò nào: đăng nhập được nhưng không làm được gì.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {held.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 rounded-lg bg-sky-50 p-3 text-sm ring-1 ring-sky-200">
              <span>
                <span className="font-semibold text-sky-900">{r.name}</span>
                {r.description && <span className="mt-0.5 block text-xs text-sky-900/70">{r.description}</span>}
                {r.publishes.length > 0 && <span className="mt-1 block text-xs font-medium text-rose-700">Được xuất bản: {r.publishes.join(', ')}</span>}
              </span>
              {!isSelf && r.grantable && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => revokeRoleAction(userProfileId, r.id))}
                  className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  <X className="size-3.5" /> Gỡ
                </button>
              )}
            </li>
          ))}
        </ul>
        {isSelf && <p className="text-xs text-muted-foreground">Bạn không tự gán hoặc gỡ vai trò của chính mình (chống tự nâng quyền).</p>}
      </section>

      {!isSelf && !locked && available.length > 0 && (
        <section className="space-y-3 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Thêm vai trò</h2>
          <RolePicker
            roles={available}
            selected={toAdd}
            disabled={isPending}
            onToggle={(id) =>
              setToAdd((prev) => {
                const next = new Set(prev)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return next
              })
            }
          />
          <div className="flex justify-end">
            <MVButton size="sm" loading={isPending} disabled={toAdd.size === 0} onClick={addSelected}>
              Gán {toAdd.size > 0 ? `${toAdd.size} vai trò` : 'vai trò'}
            </MVButton>
          </div>
        </section>
      )}
      {locked && <p className="text-sm text-muted-foreground">Người này đã nghỉ việc. Mở lại tài khoản trước khi gán vai trò.</p>}
    </div>
  )
}
