'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { MVButton } from '@/components/mv/mv-button'
import { updateEmployeeAction } from '@/app/admin/users/actions'
import { EmployeeFields, type EmployeeValue } from '@/components/admin/staff/employee-fields'
import type { Department, ManagerOption, Position } from '@/modules/access-control/infrastructure/staff.repository'

export function StaffProfileForm({
  userProfileId,
  initial,
  departments,
  positions,
  managers,
  canAddPosition,
}: {
  userProfileId: string
  initial: EmployeeValue
  departments: Department[]
  positions: Position[]
  managers: ManagerOption[]
  canAddPosition: boolean
}) {
  const router = useRouter()
  const [value, setValue] = useState(initial)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const dirty = JSON.stringify(value) !== JSON.stringify(initial)

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await updateEmployeeAction(userProfileId, value)
      setMessage(result.ok ? { ok: true, text: 'Đã lưu.' } : { ok: false, text: result.message })
      if (result.ok) router.refresh()
    })
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-base font-semibold">Phòng ban & quản lý</h2>
      <EmployeeFields
        value={value}
        onChange={setValue}
        departments={departments}
        positions={positions}
        managers={managers}
        canAddPosition={canAddPosition}
        excludeManagerUserId={userProfileId}
      />
      <div className="flex items-center justify-end gap-3">
        {message && <span className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-destructive'}`}>{message.text}</span>}
        <MVButton size="sm" loading={isPending} disabled={!dirty} onClick={save}>
          Lưu hồ sơ
        </MVButton>
      </div>
    </section>
  )
}
