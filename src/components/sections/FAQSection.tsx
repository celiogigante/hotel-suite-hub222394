import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

import { useI18n } from '@/i18n';

export default function FAQSection() {
  const { t } = useI18n();
  const faqs = [
    { q: t('sections.faq.q1'), a: t('sections.faq.a1') },
    { q: t('sections.faq.q2'), a: t('sections.faq.a2') },
    { q: t('sections.faq.q3'), a: t('sections.faq.a3') },
    { q: t('sections.faq.q4'), a: t('sections.faq.a4') },
    { q: t('sections.faq.q5'), a: t('sections.faq.a5') },
  ];

  return (
    <section id="faq" className="py-16 sm:py-24 text-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white">{t('sections.faq.title')}</h2>
          <p className="mt-3 max-w-2xl mx-auto text-white/80">{t('sections.faq.subtitle')}</p>
        </div>
        <Accordion type="single" collapsible className="w-full max-w-3xl mx-auto">
          {faqs.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-white/20">
              <AccordionTrigger className="text-left text-white">{f.q}</AccordionTrigger>
              <AccordionContent className="text-white/80">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
