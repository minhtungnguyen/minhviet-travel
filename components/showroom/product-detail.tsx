import { productTagKey, type PublicProductTag, type PublicProductTags } from '@/lib/product-tags/product-ref'
import { PopularityNote } from '@/components/product-tags/popularity-badge'
import { Check, Info, ListChecks, MapPin, Users } from 'lucide-react'
import type { ShowroomDestination, ShowroomProduct } from '@/lib/showroom/schema'
import type { ShowroomPageContent } from '@/lib/showroom/page-content'
import { SHOWROOM_HOTLINE_DISPLAY } from '@/lib/showroom/page-content'
import { Breadcrumbs, ContactButtons, FaqList, ProductCard, ProductVisual, SectionTitle, themeStyle } from '@/components/showroom/showroom-ui'
import { QUOTE_ANCHOR } from '@/components/showroom/showroom-sections'
import { bookHref } from '@/components/showroom/ticket-sections'

/** Q&A shown on every product page: the product's own, then two that apply to all. */
export function productFaqs(product: ShowroomProduct) {
  const own = product.faqs.map((f, i) => ({ id: `hoi-dap-${i + 1}`, ...f }))
  return [
    ...own,
    {
      id: 'gia-bao-nhieu',
      question: `${product.title} giá bao nhiêu?`,
      answer: `Giá phụ thuộc ngày đi, số người lớn, trẻ em và chương trình của nhà cung cấp tại thời điểm đặt. Gửi yêu cầu trên trang này hoặc gọi ${SHOWROOM_HOTLINE_DISPLAY}, Minh Việt sẽ báo giá chính xác cho bạn.`,
    },
    {
      id: 'dat-o-dau',
      question: `Đặt ${product.title.charAt(0).toLowerCase()}${product.title.slice(1)} ở đâu?`,
      answer: `Bạn đặt qua Minh Việt Travel bằng form "Nhận báo giá" bên dưới, Zalo hoặc hotline ${SHOWROOM_HOTLINE_DISPLAY}. Minh Việt kiểm tra lịch và gửi xác nhận trước khi bạn thanh toán.`,
    },
  ]
}

export function ProductDetailHero({
  content,
  product,
  destination,
  popularity,
}: {
  content: ShowroomPageContent
  product: ShowroomProduct
  destination: ShowroomDestination
  popularity?: PublicProductTag
}) {
  return (
    <section style={themeStyle(product.theme)} className="relative overflow-hidden bg-gradient-to-b from-[#eef8ff] via-[#f7fbff] to-white">
      <div aria-hidden className="pointer-events-none absolute -top-24 right-[-10%] size-[520px] rounded-full bg-[radial-gradient(circle,var(--p-to),transparent_65%)] opacity-30" />
      <div aria-hidden className="pointer-events-none absolute -left-24 top-40 size-80 rounded-full bg-[radial-gradient(circle,var(--p-from),transparent_65%)] opacity-20" />
      <div className="container-mv relative grid items-center gap-10 pb-14 pt-40 lg:grid-cols-[1.1fr_1fr] lg:pb-16 lg:pt-56">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Trang chủ', href: '/' },
              { label: content.label, href: content.basePath },
              { label: destination.name, href: `${content.basePath}/${destination.slug}` },
              { label: product.title },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/15">{product.badge}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-sm font-medium text-mv-slate shadow-sm ring-1 ring-mv-border-soft">
              <MapPin className="size-3.5 text-mv-sky-cyan" aria-hidden />
              {destination.name}, {destination.region}
            </span>
            {product.provider && (
              <span className="rounded-full bg-[linear-gradient(90deg,var(--p-from),var(--p-to))] px-3 py-1 text-sm font-semibold text-white">{product.provider}</span>
            )}
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl lg:text-[2.75rem]">{product.title}</h1>
          {popularity && <PopularityNote tag={popularity} className="mt-3" />}
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-mv-slate">{product.summary}</p>
          {product.goodFor.length > 0 && (
            <p className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              <Users className="size-4 text-mv-journey-blue" aria-hidden />
              <span className="font-semibold text-mv-deep-navy">Phù hợp:</span>
              {product.goodFor.map((g) => (
                <span key={g} className="rounded-full bg-mv-mist-blue px-3 py-1 text-mv-brand-blue">
                  {g}
                </span>
              ))}
            </p>
          )}
          <ContactButtons quoteHref={`#${QUOTE_ANCHOR}`} bookHref={content.booking ? bookHref(content, 'detail-hero', product) : undefined} bookLabel={`Đặt vé trên ${content.booking?.siteName ?? ''}`} className="mt-7" />
          <p className="mt-3 text-sm text-mv-slate/80">
            {content.booking
              ? `Bạn sẽ được chuyển sang ${content.booking.siteName}, website bán vé của Minh Việt, để chọn ngày và loại vé.`
              : 'Giá theo ngày đi và số khách. Gửi yêu cầu báo giá hoàn toàn miễn phí.'}
          </p>
        </div>
        <ProductVisual
          image={product.image ?? destination.image}
          badge={product.badge}
          placeName={destination.name}
          priority
          sizes="(min-width: 1024px) 520px, 100vw"
          className="aspect-[4/3] w-full rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-8 ring-white"
        />
      </div>
    </section>
  )
}

export function ProductDetailBody({
  content,
  product,
  related,
  destinations,
  tags = {},
}: {
  content: ShowroomPageContent
  product: ShowroomProduct
  related: ShowroomProduct[]
  destinations: ShowroomDestination[]
  /** Real-data tags (migrations/0070), parks only. */
  tags?: PublicProductTags
}) {
  const faqs = productFaqs(product)
  const destinationBySlug = new Map(destinations.map((d) => [d.slug, d]))
  return (
    <>
      <section className="bg-white py-14 lg:py-16">
        <div className="container-mv grid gap-10 lg:grid-cols-[1.4fr_1fr] grid-cols-1">
          <div className="space-y-10">
            <div>
              <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Điểm nổi bật</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {product.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-3 rounded-2xl bg-mv-ice-blue p-4 text-mv-deep-navy ring-1 ring-mv-border-soft">
                    <Check className="mt-0.5 size-5 shrink-0 text-mv-journey-blue" aria-hidden />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
            {product.description.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Giới thiệu</h2>
                <div className="mt-4 space-y-4 text-base leading-relaxed text-mv-slate">
                  {product.description.map((p) => (
                    <p key={p.slice(0, 40)}>{p}</p>
                  ))}
                </div>
              </div>
            )}
            {product.includes.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Báo giá của Minh Việt thường gồm</h2>
                <ul className="mt-4 space-y-2.5">
                  {product.includes.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-mv-deep-navy">
                      <ListChecks className="mt-0.5 size-5 shrink-0 text-mv-ticket-orange" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Hỏi đáp</h2>
              <div className="mt-4">
                <FaqList items={faqs} />
              </div>
            </div>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            {product.facts.length > 0 && (
              <div className="rounded-3xl bg-gradient-to-b from-[#f0f9ff] to-white p-6 ring-1 ring-mv-border-soft">
                <h2 className="font-display text-lg font-bold text-mv-deep-navy">Thông tin nhanh</h2>
                <dl className="mt-4 divide-y divide-mv-border-soft">
                  {product.facts.map((f) => (
                    <div key={f.label} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-mv-slate">{f.label}</dt>
                      <dd className="text-sm font-medium text-mv-deep-navy">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {product.notes.length > 0 && (
              <div className="rounded-3xl bg-[#fff8ec] p-6 ring-1 ring-[#E1BC6E]/40">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-mv-deep-navy">
                  <Info className="size-5 text-[#BA873D]" aria-hidden />
                  Lưu ý
                </h2>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-mv-slate">
                  {product.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="rounded-3xl bg-white p-6 shadow-[0_18px_40px_-24px_rgb(22_119_210/0.45)] ring-1 ring-mv-border-soft">
              <p className="font-display text-lg font-bold text-mv-deep-navy">{content.booking ? 'Sẵn sàng đi chơi?' : 'Cần báo giá nhanh?'}</p>
              <p className="mt-1 text-sm text-mv-slate">
                {content.booking
                  ? `Chọn ngày và loại vé trên ${content.booking.siteName}. Đoàn đông, gọi hotline để có giá riêng.`
                  : 'Gửi ngày đi và số khách, Minh Việt phản hồi trong giờ làm việc.'}
              </p>
              <ContactButtons quoteHref={`#${QUOTE_ANCHOR}`} bookHref={content.booking ? bookHref(content, 'detail-sidebar', product) : undefined} bookLabel="Đặt vé ngay" className="mt-4 [&>a]:w-full" />
            </div>
            {product.sources.length > 0 && (
              <details className="rounded-2xl px-1 text-xs text-mv-slate/80">
                <summary className="cursor-pointer font-medium">Thông tin tham khảo</summary>
                <ul className="mt-2 space-y-1">
                  {product.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-mv-journey-blue hover:underline">
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-2">Lịch hoạt động và chính sách có thể thay đổi; Minh Việt xác nhận lại khi báo giá.</p>
              </details>
            )}
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="bg-gradient-to-b from-white to-[#f4faff] py-14">
          <div className="container-mv">
            <SectionTitle eyebrow="Gợi ý thêm" title="Có thể bạn cũng quan tâm" />
            <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {related.map((p) => {
                const d = destinationBySlug.get(p.destinationSlug)
                return d ? <ProductCard key={p.slug} product={p} destination={d} href={`${content.basePath}/${d.slug}/${p.slug}`} bookable={Boolean(content.booking)} popularity={tags[productTagKey('park', p.slug)]} /> : null
              })}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
