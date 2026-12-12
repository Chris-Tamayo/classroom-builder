import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { getRoute } from '@/seo/routes';

interface Q { name: string; acceptedAnswer: { text: string } }

/**
 * Renders the FAQ for a route from the FAQPage JSON-LD in routes.json, so the visible questions and the
 * structured data can never disagree (Google requires FAQ markup to match what is on the page).
 */
export const RouteFaq = ({ path, heading = 'Frequently asked questions' }: { path: string; heading?: string }) => {
  const faq = getRoute(path)?.jsonLd.find((x) => x['@type'] === 'FAQPage') as { mainEntity?: Q[] } | undefined;
  const items = faq?.mainEntity ?? [];
  if (!items.length) return null;
  return (
    <div>
      <h2 className="text-xl font-semibold text-foreground mb-3">{heading}</h2>
      <Accordion type="multiple" className="w-full -mt-2">
        {items.map((q, i) => (
          <AccordionItem key={q.name} value={`faq-${i}`} className={i === items.length - 1 ? 'border-b-0' : undefined}>
            <AccordionTrigger className="text-foreground text-left">{q.name}</AccordionTrigger>
            <AccordionContent>{q.acceptedAnswer.text}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
};

export default RouteFaq;
