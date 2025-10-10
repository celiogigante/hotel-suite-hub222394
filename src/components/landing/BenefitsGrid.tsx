import { CheckCircle2, Globe, Smartphone, MessageSquare, LayoutGrid, LineChart } from 'lucide-react';

export default function BenefitsGrid() {
  const items = [
    { icon: CheckCircle2, title: 'Reservas diretas sem comissão', desc: 'Reduza custos e receba as reservas direto no seu painel.' },
    { icon: Smartphone, title: 'Site rápido e responsivo', desc: 'Experiência perfeita no celular, tablet e desktop.' },
    { icon: Globe, title: '3 idiomas automáticos', desc: 'Português, Inglês e Espanhol sem esforço.' },
    { icon: MessageSquare, title: 'Integração com WhatsApp e Maps', desc: 'Contato imediato e localização precisa.' },
    { icon: LayoutGrid, title: 'Painel simples e completo', desc: 'Acompanhe reservas, ocupação e pagamentos em um só lugar.' },
    { icon: LineChart, title: 'SEO para aparecer no Google', desc: 'Estrutura otimizada para atrair hóspedes diretos.' },
  ];
  return (
    <section className="py-16 sm:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold">O que seu hotel ganha</h2>
          <p className="mt-3 text-muted-foreground">Benefícios claros para aumentar reservas e reduzir custos.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center gap-3 mb-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-lg">{title}</h3>
              </div>
              <p className="text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
