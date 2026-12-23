'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Mail, X } from 'lucide-react'
import { LETTER_PATH } from '@/lib/student-tours/letter/model'
import { cn } from '@/lib/utils'

/**
 * Nút nổi góc trái dưới "Thư ngỏ gửi Nhà trường": hiện sau khi cuộn qua đầu
 * trang, ẩn khi khối thư ngỏ hoặc biểu mẫu đang trên màn hình, đóng được.
 */
export function LetterFloatingButton({ label }: { label: string }) {
  const [scrolled, setScrolled] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 600)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    const targets = ['thu-ngo', 'tu-van'].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el))
    const visible = new Set<Element>()
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target)
        else visible.delete(e.target)
      }
      setBlocked(visible.size > 0)
    })
    targets.forEach((el) => io.observe(el))
    return () => {
      window.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [])

  const show = scrolled && !blocked && !closed
  return (
    <div
      className={cn(
        'fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-3 z-40 flex items-center transition-all duration-300 motion-reduce:transition-none sm:bottom-5 md:bottom-6 md:left-6',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
      )}
      aria-hidden={!show}
    >
      <Link
        href={LETTER_PATH}
        tabIndex={show ? 0 : -1}
        className="group flex items-center gap-2.5 rounded-full bg-[#0B1F5C] py-2 pl-2 pr-4 text-sm font-bold text-white shadow-[0_10px_28px_rgba(11,31,92,0.35)] ring-1 ring-white/10 transition hover:bg-[#13307E]"
      >
        <span className="relative grid size-9 place-items-center rounded-full bg-gradient-to-br from-[#F2CF6B] to-[#B8860B] text-[#0B1F5C]">
          <Mail className="size-4.5 transition-transform group-hover:-rotate-12" />
          <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-rose-500 ring-2 ring-[#0B1F5C] motion-safe:animate-pulse" />
        </span>
        {label}
      </Link>
      <button
        type="button"
        onClick={() => setClosed(true)}
        tabIndex={show ? 0 : -1}
        aria-label="Ẩn nút thư ngỏ"
        className="-ml-2 grid size-6 -translate-y-5 place-items-center rounded-full bg-white text-slate-500 shadow ring-1 ring-slate-200 hover:text-slate-800"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}
