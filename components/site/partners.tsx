import { Reveal } from '@/components/mv/reveal'
import { PartnerLogoGroups } from '@/components/partners/partner-logo-strip'

/** About page partner rows, from Admin → Đối tác (one row per category). */
export function Partners() {
  return (
    <section id="doi-tac" className="scroll-mt-24 border-y border-border bg-sand py-8">
      <div className="container-mv">
        <Reveal>
          <PartnerLogoGroups />
        </Reveal>
      </div>
    </section>
  )
}
