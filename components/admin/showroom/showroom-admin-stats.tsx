import Link from 'next/link'
import { Building2, EyeOff, Eye, ImageOff, PencilLine, Ship, StarOff } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { MIN_PHOTOS, showroomAdminHref, type ShowroomAdminFilters, type ShowroomAdminStats } from '@/lib/showroom/admin-filters'

interface Card {
  key: string
  value: number
  label: string
  hint: string
  icon: LucideIcon
  href: string
  active: boolean
  /** Yellow when the number is above 0: something to fix. */
  warn?: boolean
}

const CLEARED: Partial<ShowroomAdminFilters> = {
  q: '',
  area: undefined,
  group: undefined,
  type: undefined,
  stars: undefined,
  supplier: undefined,
  status: undefined,
  missingPhotos: false,
}

/** The five numbers at the top of Admin → Du thuyền & Khách sạn. Each card is a link that applies its filter. */
export function ShowroomAdminStatsCards({ filters, stats, noun }: { filters: ShowroomAdminFilters; stats: ShowroomAdminStats; noun: string }) {
  const hotel = filters.kind === 'HOTEL'
  const only = (change: Partial<ShowroomAdminFilters>) => showroomAdminHref(filters, { ...CLEARED, ...change })
  const cards: Card[] = [
    { key: 'total', value: stats.total, label: `Tổng số ${noun}`, hint: 'Bấm để xem tất cả', icon: hotel ? Building2 : Ship, href: only({}), active: false },
    { key: 'hien', value: stats.published, label: 'Đang hiển thị', hint: 'Khách đang thấy', icon: Eye, href: only({ status: 'hien' }), active: filters.status === 'hien' },
    { key: 'nhap', value: stats.draft, label: 'Nháp', hint: 'Chưa đăng', icon: PencilLine, href: only({ status: 'nhap' }), active: filters.status === 'nhap' },
    hotel
      ? { key: 'sao', value: stats.unverifiedStars, label: 'Chưa xác minh sao', hint: 'Web không hiện sao', icon: StarOff, href: only({ stars: 'chua' }), active: filters.stars === 'chua', warn: true }
      : { key: 'an', value: stats.archived, label: 'Đã ẩn', hint: 'Không còn trên web', icon: EyeOff, href: only({ status: 'an' }), active: filters.status === 'an' },
    { key: 'anh', value: stats.missingPhotos, label: 'Thiếu ảnh', hint: `Dưới ${MIN_PHOTOS} ảnh`, icon: ImageOff, href: only({ missingPhotos: true }), active: filters.missingPhotos, warn: true },
  ]

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 md:gap-3">
      {cards.map((card) => {
        const warn = card.warn && card.value > 0
        const Icon = card.icon
        return (
          <Link
            key={card.key}
            href={card.href}
            aria-current={card.active ? 'true' : undefined}
            className={`relative rounded-xl border p-3 transition hover:border-primary md:p-3.5 ${
              warn ? 'border-warning/60 bg-warning/10' : 'border-border bg-card'
            } ${card.active ? 'ring-2 ring-primary' : ''}`}
          >
            <span className={`absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-lg ${warn ? 'bg-warning/20 text-warning-foreground' : 'bg-secondary text-primary'}`}>
              <Icon className="size-4" aria-hidden />
            </span>
            <span className={`block font-display text-2xl font-bold leading-tight ${warn ? 'text-amber-700' : 'text-foreground'}`}>{card.value}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{card.label}</span>
            <span className="mt-1.5 block text-[11px] text-primary">
              {card.key === 'total' ? card.hint : `${card.hint} · bấm để lọc`}
            </span>
          </Link>
        )
      })}
    </div>
  )
}
