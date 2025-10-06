import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

export default function FAQSection() {
  const faqs = [
    { q: 'Como funciona o período de testes?', a: 'Você pode se registrar e testar gratuitamente por 14 dias. Sem cartão de crédito.' },
    { q: 'Há suporte e treinamento?', a: 'Sim. Oferecemos suporte por email e WhatsApp, além de materiais de onboarding.' },
    { q: 'Posso cancelar quando quiser?', a: 'Sim, o plano pode ser cancelado a qualquer momento, sem multas.' },
    { q: 'Como são os preços?', a: 'Os planos variam conforme a quantidade de quartos e recursos. Consulte a página de Preços.' },
    { q: 'Os dados estão seguros?', a: 'Sim. Utilizamos autenticação e padrões de segurança alinhados à LGPD.' }
  ];

  return (
    <section id="faq" className="py-16 sm:py-24 text-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white">Perguntas Frequentes</h2>
          <p className="mt-3 max-w-2xl mx-auto text-white/80">Tire suas dúvidas sobre implementação, suporte e planos.</p>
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
