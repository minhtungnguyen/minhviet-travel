'use client'

import { Lock } from 'lucide-react'

export type RoleOption = {
  id: string
  key: string
  name: string
  description: string | null
  grantable: boolean
  publishes: string[]
}

/** Checkbox list of roles. Roles stronger than the admin are shown but disabled (the database refuses them anyway). */
export function RolePicker({
  roles,
  selected,
  onToggle,
  disabled,
}: {
  roles: RoleOption[]
  selected: Set<string>
  onToggle: (id: string) => void
  disabled?: boolean
}) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {roles.map((r) => {
        const checked = selected.has(r.id)
        return (
          <li key={r.id}>
            <label
              className={`flex h-full cursor-pointer gap-3 rounded-lg border p-3 text-sm transition ${
                checked ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border bg-background hover:bg-secondary/40'
              } ${!r.grantable ? 'cursor-not-allowed opacity-60' : ''}`}
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
                checked={checked}
                disabled={disabled || !r.grantable}
                onChange={() => onToggle(r.id)}
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold text-foreground">
                  {r.name}
                  {!r.grantable && <Lock className="size-3.5 text-muted-foreground" aria-label="Mạnh hơn quyền của bạn" />}
                </span>
                {r.description && <span className="mt-0.5 block text-xs text-muted-foreground">{r.description}</span>}
                {r.publishes.length > 0 && (
                  <span className="mt-1 block text-xs font-medium text-rose-700">Được xuất bản: {r.publishes.join(', ')}</span>
                )}
                {!r.grantable && <span className="mt-1 block text-xs text-muted-foreground">Chỉ SUPER_ADMIN gán được.</span>}
              </span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}
