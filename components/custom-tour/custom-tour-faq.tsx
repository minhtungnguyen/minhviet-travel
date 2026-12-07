import Link from 'next/link'
import { FaqSideRails } from '@/components/promo/faq-side-rails'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { Accordion, AccordionItem, AccordionTrigger, AccordionPanel } from '@/components/ui/accordion'
import { parseInlineLinks, type CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

/**
 * Answers come from CMS as plain text; an inline internal link is written
 * `[chữ](/duong-dan)` and rendered as a Next `Link` here. The plain-text
 * form (`stripInlineLinks`) is what a FAQPage JSON-LD generator would use.
 */
function Answer({ text }: { text: string }) {
  return (
    <>
      {parseInlineLinks(text).map((part, i) =>
        'href' in part ? (
          <Link key={i} href={part.href} className="font-semibold text-mv-journey-blue hover:underline">
            {part.label}
          </Link>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  )
}

export function CustomTourFAQ({ content }: { content: CustomTourContent['faq'] }) {
  return (
    <section className="section-py-md border-t border-mv-border-soft bg-mv-ice-blue">
      <div className="container-mv">
        <SectionHeader eyebrow={content.eyebrow} title={content.title} className="max-w-2xl" />

        <FaqSideRails path="/tour-thiet-ke" rightOnly className="mt-10 max-w-3xl">
        <Reveal>
          <Accordion className="rounded-2xl bg-card px-6 shadow-soft">
            {content.items.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionPanel>
                  <Answer text={item.answer} />
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
        </FaqSideRails>
      </div>
    </section>
  )
}
