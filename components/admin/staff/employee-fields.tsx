'use client'

import { useState, useTransition } from 'react'
import { Plus } from 'lucide-react'
import { createPositionAction } from '@/app/admin/users/actions'
import type { Department, ManagerOption, Position } from '@/modules/access-control/infrastructure/staff.repository'

export type EmployeeValue = {
  departmentId: string | null
  positionId: string | null
  managerUserId: string | null
  employeeCode: string | null
  hireDate: string | null
}

const field = 'h-11 w-full rounded-lg border border-border bg-background px-3 text-sm'

export function EmployeeFields({
  value,
  onChange,
  departments,
  positions: initialPositions,
  managers,
  canAddPosition,
  excludeManagerUserId,
}: {
  value: EmployeeValue
  onChange: (next: EmployeeValue) => void
  departments: Department[]
  positions: Position[]
  managers: ManagerOption[]
  canAddPosition: boolean
  excludeManagerUserId?: string
}) {
  const [positions, setPositions] = useState(initialPositions)
  const [newTitle, setNewTitle] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const deptPositions = positions.filter((p) => p.departmentId === value.departmentId)
  const set = (patch: Partial<EmployeeValue>) => onChange({ ...value, ...patch })

  function addPosition() {
    if (!value.departmentId) return
    setError(null)
    startTransition(async () => {
      const result = await createPositionAction(value.departmentId!, newTitle)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setPositions((p) => [...p, result.position])
      set({ positionId: result.position.id })
      setNewTitle('')
      setAdding(false)
    })
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="space-y-1.5 text-sm">
        <span className="font-medium text-foreground">Phòng ban</span>
        <select
          className={field}
          value={value.departmentId ?? ''}
          onChange={(e) => set({ departmentId: e.target.value || null, positionId: null })}
        >
          <option value="">— Chưa gán —</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-1.5 text-sm">
        <span className="font-medium text-foreground">Chức vụ</span>
        {!adding ? (
          <div className="flex gap-2">
            <select
              className={field}
              value={value.positionId ?? ''}
              disabled={!value.departmentId}
              onChange={(e) => set({ positionId: e.target.value || null })}
            >
              <option value="">{value.departmentId ? (deptPositions.length ? '— Chưa gán —' : 'Phòng này chưa có chức vụ') : 'Chọn phòng ban trước'}</option>
              {deptPositions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            {canAddPosition && value.departmentId && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-secondary/60"
              >
                <Plus className="size-3.5" /> Thêm
              </button>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            <input className={field} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="VD: Trưởng phòng" maxLength={80} />
            <button
              type="button"
              disabled={isPending || newTitle.trim().length < 2}
              onClick={addPosition}
              className="h-11 shrink-0 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              Lưu
            </button>
            <button type="button" onClick={() => setAdding(false)} className="h-11 shrink-0 px-2 text-xs text-muted-foreground">
              Hủy
            </button>
          </div>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <label className="space-y-1.5 text-sm">
        <span className="font-medium text-foreground">Người quản lý trực tiếp</span>
        <select className={field} value={value.managerUserId ?? ''} onChange={(e) => set({ managerUserId: e.target.value || null })}>
          <option value="">— Không có —</option>
          {managers
            .filter((m) => m.userProfileId !== excludeManagerUserId)
            .map((m) => (
              <option key={m.userProfileId} value={m.userProfileId}>
                {m.displayName}
              </option>
            ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-foreground">Mã nhân viên</span>
          <input
            className={field}
            value={value.employeeCode ?? ''}
            maxLength={50}
            placeholder="Không bắt buộc"
            onChange={(e) => set({ employeeCode: e.target.value || null })}
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-foreground">Ngày vào làm</span>
          <input type="date" className={field} value={value.hireDate ?? ''} onChange={(e) => set({ hireDate: e.target.value || null })} />
        </label>
      </div>
    </div>
  )
}
