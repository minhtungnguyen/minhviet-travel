import { HeartPulse, Luggage, Plane, ShieldAlert, ShieldCheck, Siren } from 'lucide-react'
import { SectionTitle } from '@/components/service-page/service-ui'
import { formatBenefitLimit } from '@/lib/insurance/format-benefit-limit'
import type { BenefitRow } from '@/types/insurance'

/**
 * A curated highlight subset of the full benefit table (structural
 * selection of which real rows to feature, not invented copy) — the full
 * 26+-row table with all 3 plans lives in the Compare Plan section below;
 * this section is meant to be a scannable, above-the-table teaser.
 */
const HIGHLIGHT_CODES: { code: string; icon: typeof ShieldCheck }[] = [
  { code: '1', icon: HeartPulse },
  { code: '6', icon: Siren },
  { code: '5', icon: ShieldAlert },
  { code: '9', icon: ShieldCheck },
  { code: '10', icon: Plane },
  { code: '18', icon: Luggage },
]

/** Shows the highest (Plan C) limit for each highlighted row, in VND — the currency most visitors on this site think in. */
export function InsuranceBenefitsSection({ benefitRows }: { benefitRows: BenefitRow[] }) {
  const byCode = new Map(benefitRows.map((row) => [row.code, row]))
  const highlights = HIGHLIGHT_CODES.map(({ code, icon }) => ({ row: byCode.get(code), icon })).filter(
    (entry): entry is { row: BenefitRow; icon: typeof ShieldCheck } => entry.row !== undefined,
  )

  if (highlights.length === 0) return null

  return (
    <section className="section-py-lg bg-gradient-to-b from-[#f0f9ff] to-white">
      <div className="container-mv">
        <SectionTitle
          eyebrow="Quyền lợi bảo hiểm"
          title="Quyền lợi nổi bật"
          description="Mức cao nhất của gói C cho một số quyền lợi chính. Xem đầy đủ và so sánh cả 3 gói ở bảng bên dưới."
          center
        />

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.map(({ row, icon: Icon }) => (
            <div key={row.code} className="flex h-full flex-col gap-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-mv-border-soft">
                <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-mv-sky-cyan to-mv-journey-blue text-white">
                  <Icon className="size-5" strokeWidth={1.75} />
                </div>
                <h3 className="font-display text-base font-bold text-mv-deep-navy">{row.label}</h3>
                <p className="mt-auto font-display text-2xl font-extrabold text-mv-ticket-orange">{formatBenefitLimit(row.limits.C, 'vnd')}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
