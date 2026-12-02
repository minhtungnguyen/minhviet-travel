import {
  MapPin,
  CalendarDays,
  Route,
  Building,
  Bus,
  UtensilsCrossed,
  Activity,
  UsersRound,
  PartyPopper,
  Ticket,
  Mic2,
  Camera,
  ShieldCheck,
  Gift,
  Star,
  Languages,
  Radio,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

/** Icon per item name; any other name gets a generic icon. */
const ITEM_ICON: Record<string, LucideIcon> = {
  'Điểm đến': MapPin,
  'Thời gian': CalendarDays,
  'Lịch trình': Route,
  'Khách sạn': Building,
  'Phương tiện': Bus,
  'Nhà hàng': UtensilsCrossed,
  'Hoạt động': Activity,
  'Team Building': UsersRound,
  'Gala Dinner': PartyPopper,
  'Vé tham quan': Ticket,
  'MC / nghệ sĩ': Mic2,
  Media: Camera,
  'Bảo hiểm': ShieldCheck,
  'Quà tặng': Gift,
  'Yêu cầu VIP': Star,
  'Ngôn ngữ': Languages,
  'Điều phối tại chỗ': Radio,
}

export function CustomizationSection({ content }: { content: CustomTourContent['customization'] }) {
  return (
    <section className="section-py-md border-t border-mv-border-soft bg-mv-mist-blue">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
          description={content.description || undefined}
          className="max-w-2xl"
        />

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {content.groups.map((group, gi) => (
            <Reveal key={group.label} delay={gi * 90}>
              <div className="h-full rounded-2xl bg-card p-6 shadow-soft">
                <h3 className="eyebrow text-[11px] font-semibold text-mv-journey-blue">{group.label}</h3>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {group.items.map((item) => {
                    const Icon = ITEM_ICON[item] ?? Sparkles
                    return (
                      <li
                        key={item}
                        className="inline-flex items-center gap-2 rounded-full border border-mv-border-soft bg-mv-mist-blue/60 px-3.5 py-2 text-sm font-medium text-mv-deep-navy"
                      >
                        <Icon className="size-4 text-mv-journey-blue" strokeWidth={1.75} />
                        {item}
                      </li>
                    )
                  })}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
