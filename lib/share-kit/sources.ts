import 'server-only'
import { getLatestArticles, getPublicArticle } from '@/lib/content/content-public'
import { getGroupTours } from '@/lib/group-tours/repository'
import { durationLong, formatDate, formatVnd, nextDepartureDate, recurrenceLabel, todayInVietnam, tourHref, tourPriceFrom, upcomingDepartures } from '@/lib/group-tours/derive'
import { getDealBoard } from '@/lib/deals/deals-public'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { PublicDeal } from '@/lib/deals/deals-public'
import type { ShareFormContentType, ShareSource } from '@/lib/share-kit/share-kit'

/**
 * Published content the Share Kit can turn into posts. Only what the public
 * site already shows (public loaders), so a kit never leaks a draft, an
 * internal note or a partner's net price.
 */

const dateVn = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })

function fromTour(tour: GroupTour): ShareSource {
  const today = todayInVietnam()
  const upcoming = upcomingDepartures(tour.departures, today)
  const next = nextDepartureDate(upcoming, tour.recurrence, today)
  const price = tourPriceFrom(upcoming, tour.recurrence, tour.priceOptions)
  const facts = [
    durationLong(tour.durationDays, tour.durationNights),
    tour.departureCities.length ? `Khởi hành từ ${tour.departureCities.join(', ')}` : '',
    tour.recurrence ? recurrenceLabel(tour.recurrence) : next ? `Ngày đi gần nhất: ${formatDate(next).dmy}` : '',
    price ? `Giá từ ${formatVnd(price)}/khách` : '',
  ].filter(Boolean)
  return {
    type: 'group_tour',
    ref: tour.slug,
    title: tour.name,
    summary: tour.summary,
    path: tourHref(tour),
    image: tour.gallery[0] ? { src: tour.gallery[0].src, alt: tour.gallery[0].alt } : null,
    facts,
    highlights: tour.highlights,
    tagWords: [...tour.destinations, ...tour.countries].slice(0, 4),
  }
}

function fromDeal(item: PublicDeal): ShareSource {
  const d = item.deal
  const facts = [d.badge, d.travelPeriod ?? '', d.priceNote ?? '', `Hạn ưu đãi: ${dateVn.format(new Date(d.endsAt))}`, d.code ? `Mã ưu đãi: ${d.code}` : ''].filter(Boolean)
  return {
    type: 'deal',
    ref: item.slug,
    title: item.title,
    summary: item.excerpt,
    path: item.href,
    image: item.image?.src ? item.image : null,
    facts,
    highlights: d.highlights,
    tagWords: [],
  }
}

export type ShareSourceOption = { type: ShareFormContentType; ref: string; title: string; path: string }

/** Pick list for "Tạo bài chia sẻ": newest articles, every published tour ghép, deals still running. */
export async function listShareSources(): Promise<Record<ShareFormContentType, ShareSourceOption[]>> {
  const [articles, intl, domestic, board] = await Promise.all([getLatestArticles(40), getGroupTours('INTERNATIONAL'), getGroupTours('DOMESTIC'), getDealBoard()])
  return {
    article: articles.filter((a) => a.source === 'cms').map((a) => ({ type: 'article' as const, ref: a.slug, title: a.title, path: a.href })),
    group_tour: [...intl.tours, ...domestic.tours].map((t) => ({ type: 'group_tour' as const, ref: t.slug, title: t.name, path: tourHref(t) })),
    deal: board.usingSamples ? [] : board.deals.filter((d) => d.state !== 'ended').map((d) => ({ type: 'deal' as const, ref: d.slug, title: d.title, path: d.href })),
  }
}

export async function getShareSource(type: ShareFormContentType, ref: string): Promise<ShareSource | null> {
  if (type === 'article') {
    const a = await getPublicArticle(ref)
    if (!a) return null
    return {
      type,
      ref: a.slug,
      title: a.title,
      summary: a.excerpt,
      path: a.href,
      image: a.image?.src ? { src: a.image.share ?? a.image.src, alt: a.image.alt } : null,
      facts: [],
      highlights: [],
      tagWords: a.category ? [a.category.name] : [],
    }
  }
  if (type === 'group_tour') {
    const [intl, domestic] = await Promise.all([getGroupTours('INTERNATIONAL'), getGroupTours('DOMESTIC')])
    const tour = [...intl.tours, ...domestic.tours].find((t) => t.slug === ref)
    return tour ? fromTour(tour) : null
  }
  const board = await getDealBoard()
  if (board.usingSamples) return null
  const deal = board.deals.find((d) => d.slug === ref)
  return deal ? fromDeal(deal) : null
}
