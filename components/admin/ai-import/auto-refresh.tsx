'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Re-renders the server page every few seconds while the AI is still reading. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter()
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), seconds * 1000)
    return () => window.clearInterval(id)
  }, [router, seconds])
  return null
}
