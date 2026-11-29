'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { MVButton } from '@/components/mv/mv-button'
import { createDealCategoryAction } from '@/app/admin/uu-dai/actions'

export function CreateDealCategoryButton({ websiteId }: { websiteId: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <MVButton
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await createDealCategoryAction(websiteId)
            if (!r.ok) setError(r.message)
            else router.refresh()
          })
        }
      >
        Tạo chuyên mục Ưu đãi
      </MVButton>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
