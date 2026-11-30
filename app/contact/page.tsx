import type { Metadata } from 'next'
import { Phone, Mail, MapPin, Clock } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { PageHero } from '@/components/site/page-hero'
import { ContactForm } from '@/components/site/contact-form'
import { Reveal } from '@/components/mv/reveal'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { ConnectChannels } from '@/components/site/connect-channels'
import { LazyOfficeMap } from '@/components/site/lazy-office-map'

export const metadata: Metadata = {
  title: 'Liên hệ | Minh Việt Travel',
  description: 'Kết nối với đội ngũ chuyên viên tư vấn giải pháp du lịch doanh nghiệp & MICE của Minh Việt Travel.',
}

export default async function ContactPage() {
  const site = await getSiteInfo()
  const phones = [site.hotline, site.hotlineSecondary, site.landline].filter((p) => p !== null)
  const info = [
    { icon: MapPin, label: 'Địa chỉ', value: site.address },
    { icon: Phone, label: `Hotline ${site.supportHours}`, value: phones.map((p) => p.display).join(' · ') },
    { icon: Mail, label: 'Email', value: site.email },
    ...(site.officeHours ? [{ icon: Clock, label: 'Giờ làm việc', value: site.officeHours }] : []),
  ]
  return (
    <SiteChrome>
      <PageHero
        eyebrow="Liên hệ"
        title="Kết nối với đội ngũ chuyên viên Minh Việt"
        description="Chia sẻ nhu cầu của bạn — chuyên viên tư vấn sẽ phản hồi trong vòng 24 giờ làm việc."
        breadcrumb="Liên hệ"
      />

      <section className="bg-background py-20 lg:py-28">
        <div className="container-mv grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
          <Reveal>
            <div className="rounded-3xl bg-gradient-to-br from-navy to-deep p-8 shadow-soft-lg sm:p-9">
              <p className="eyebrow text-[11px] font-semibold text-gold">Thông tin liên hệ</p>
              <h2 className="mt-3 font-display text-xl font-bold text-paper">{site.legalName}</h2>
              <ul className="mt-7 space-y-6">
                {info.map((i) => {
                  const Icon = i.icon
                  return (
                    <li key={i.label} className="flex items-start gap-3.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-gold">
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <p className="text-xs text-paper/50">{i.label}</p>
                        <p className="mt-0.5 text-sm font-medium text-paper">{i.value}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div id="form-tu-van" className="scroll-mt-28">
              <ContactForm />
            </div>
          </Reveal>
        </div>

        <div className="container-mv mt-16 lg:mt-20">
          <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Kết nối nhanh với Minh Việt</h2>
          <p className="mt-2 max-w-2xl text-sm text-mv-slate">
            Nhắn Zalo cho chuyên viên, vào nhóm ưu đãi, theo dõi Zalo OA và Fanpage, hoặc mở bản đồ chỉ đường tới văn phòng. Trên máy tính, bạn quét mã bằng điện thoại.
          </p>
          <ConnectChannels tone="light" className="mt-8" />
        </div>

        <div className="container-mv mt-16 lg:mt-20">
          <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Đường tới văn phòng</h2>
          <p className="mt-2 max-w-2xl text-sm text-mv-slate">Bấm Chỉ đường để Google Maps dẫn đường từ chỗ bạn tới văn phòng.</p>
          <div className="mt-8">
            <LazyOfficeMap />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
