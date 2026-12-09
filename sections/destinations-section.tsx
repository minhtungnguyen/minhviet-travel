import { getHomepageContent } from '@/lib/cms/client'
import { SectionHeading } from '@/components/homepage/section-heading'
import { DestinationsRail } from '@/components/homepage/destinations-rail'
import { MascotHeading } from '@/components/mascot/mascot-heading'

export async function DestinationsSection() {
  const { destinations } = await getHomepageContent()

  return (
    <section id="diem-den" className="section-py-lg scroll-mt-28 lg:scroll-mt-48 border-t border-mv-border-soft bg-mv-mist-blue">
      <div className="container-mv">
        <MascotHeading spot="spotExplore">
          <SectionHeading
            title={
              <>
                {destinations.title} <span className="text-mv-journey-blue">{destinations.titleAccent}</span>
              </>
            }
            className="max-w-2xl"
          />
        </MascotHeading>
        <DestinationsRail destinations={destinations.destinations} />
      </div>
    </section>
  )
}
