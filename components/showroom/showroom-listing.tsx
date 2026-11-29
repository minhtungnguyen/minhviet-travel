import Link from 'next/link'
import { Ship, Building2 } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ShowroomHero } from '@/components/showroom/showroom-hero'
import { ShowroomCard } from '@/components/showroom/showroom-card'
import { ShowroomConsultationForm } from '@/components/showroom/showroom-consultation-form'
import { ShowroomListingJsonLd, ShowroomFaqJsonLd } from '@/components/showroom/showroom-json-ld'
import { ShowroomAudiences, ShowroomCompareTable, ShowroomFaq, ShowroomGuide, ShowroomSteps } from '@/components/showroom/showroom-editorial'
import { SHOWROOM_EDITORIAL } from '@/lib/showroom/showroom-content'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { getShowroom, groupByArea, groupByRegion, type ShowroomAreaGroup } from '@/lib/showroom/showroom-repository'
import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

function AreaSection({ group, basePath, noun }: { group: ShowroomAreaGroup; basePath: string; noun: string }) {
  return (
    <section id={group.area.slug} className="scroll-mt-36">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl font-bold text-mv-deep-navy">{group.area.name}</h3>
          {group.area.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{group.area.description}</p>}
        </div>
        <span className="text-sm text-muted-foreground">
          {group.items.length} {noun}
        </span>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {group.items.map((item) => (
          <ShowroomCard key={item.id} item={item} href={`${basePath}/${item.slug}`} areaName={group.area.name} />
        ))}
      </div>
    </section>
  )
}

/** Shared listing page for /cruises (grouped by bay) and /hotels (grouped by region → area). */
export async function ShowroomListing({ kind }: { kind: ShowroomKind }) {
  const config = SHOWROOM_CONFIG[kind]
  const data = await getShowroom(kind)
  const areaGroups = groupByArea(data)
  const regionGroups = kind === 'HOTEL' ? groupByRegion(data) : []
  const Icon = kind === 'CRUISE' ? Ship : Building2
  const editorial = SHOWROOM_EDITORIAL[kind]
  const listedItems = areaGroups.flatMap((group) => group.items)

  return (
    <SiteChrome>
      <ShowroomListingJsonLd config={config} items={listedItems} />
      <ShowroomFaqJsonLd faqs={editorial.faqs} />
      <ShowroomHero
        eyebrow={config.heroEyebrow}
        title={config.heroTitle}
        description={config.heroDescription}
        image={config.heroImage}
        breadcrumb={config.label}
        anchors={areaGroups.map((group) => ({ id: group.area.slug, label: group.area.name, count: group.items.length }))}
      />

      <div className="bg-white py-14 lg:py-20">
        <div className="container-mv flex flex-col gap-16 lg:gap-20">
          <ShowroomGuide editorial={editorial} availableAreas={new Set(areaGroups.map((group) => group.area.slug))} />
          {areaGroups.length === 0 && (
            <div className="rounded-2xl border border-dashed border-mv-border-soft p-10 text-center">
              <Icon className="mx-auto size-8 text-mv-journey-blue" />
              <p className="mt-3 text-muted-foreground">
                Danh sách đang được cập nhật. Gọi hoặc nhắn Zalo để Minh Việt gợi ý {config.noun} phù hợp.
              </p>
            </div>
          )}

          {kind === 'CRUISE' &&
            areaGroups.map((group) => <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} />)}

          {kind === 'HOTEL' &&
            regionGroups.map((region) => (
              <div key={region.region} className="flex flex-col gap-12">
                <h2 className="flex items-center gap-4 font-display text-sm font-semibold tracking-[0.18em] text-[#a57a2c] uppercase">
                  {region.region}
                  <span className="h-px flex-1 bg-gold/40" />
                </h2>
                {region.areas.map((group) => (
                  <AreaSection key={group.area.id} group={group} basePath={config.basePath} noun={config.noun} />
                ))}
              </div>
            ))}

          {kind === 'CRUISE' && <ShowroomCompareTable items={listedItems} areas={data.areas} basePath={config.basePath} />}
          <ShowroomAudiences editorial={editorial} items={listedItems} basePath={config.basePath} />
          <ShowroomSteps editorial={editorial} />
          <ShowroomFaq editorial={editorial} />

          <div className="rounded-2xl bg-mv-ice-blue p-6 text-sm text-mv-deep-navy/80 sm:p-8">
            <p className="font-semibold text-mv-deep-navy">Không thấy {config.noun} bạn cần?</p>
            <p className="mt-1">
              Đây là những {config.noun} Minh Việt hay đặt cho khách. Minh Việt vẫn đặt được nhiều nơi khác:{' '}
              <a href="#bao-gia" className="font-semibold text-mv-journey-blue hover:underline">
                gửi yêu cầu
              </a>{' '}
              hoặc xem thêm{' '}
              <Link href={kind === 'CRUISE' ? '/hotels' : '/cruises'} className="font-semibold text-mv-journey-blue hover:underline">
                {kind === 'CRUISE' ? 'khách sạn' : 'du thuyền'}
              </Link>
              ,{' '}
              <Link href="/combo" className="font-semibold text-mv-journey-blue hover:underline">
                combo
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      <ShowroomConsultationForm config={config} />
    </SiteChrome>
  )
}
