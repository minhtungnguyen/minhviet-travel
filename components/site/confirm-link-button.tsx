'use client'

import { useFormStatus } from 'react-dom'
import { Loader2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'

export function ConfirmLinkButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <MVButton type="submit" variant="primary" size="md" className="w-full" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {pending ? 'Đang xác nhận...' : label}
    </MVButton>
  )
}
