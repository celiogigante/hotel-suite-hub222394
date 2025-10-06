import { CheckCircle2, Calendar, Users, CreditCard, Lock, BarChart3, Globe, Smartphone } from 'lucide-react';

export default function FeaturesSection() {
  const features = [
    {
      icon: Calendar,
      title: 'Reservas Inteligentes',
      desc: 'Gestão de reservas com disponibilidade em tempo real, bloqueios e overbooking controlado.'
    },
    {
      icon: Users,
      title: 'Front Desk',
      desc: 'Check-in/checkout ágil, organização de hóspedes, preferências e histórico.'
    },
    {
      icon: CreditCard,
      title: 'Pagamentos Integrados',
      desc: 'Cobranças com cartão e PIX, faturas e recibos automatizados.'
    },
    {
      icon: Lock,
      title: 'Segurança de Dados',
      desc: 'Autenticação, controle de acesso e conformidade com LGPD.'
    },
    {
      icon: BarChart3,
      title: 'Relatórios & Indicadores',
      desc: 'KPIs de ocupação, receita, canais e performance em tempo real.'
    },
    {
      icon: Globe,
      title: 'Multilíngue & Moedas',
      desc: 'Conteúdo em múltiplos idiomas e suporte a diferentes moedas.'
    },
    {
      icon: Smartphone,
      title: 'Responsivo & Mobile',
      desc: 'Usabilidade perfeita no celular para sua equipe e hóspedes.'
    },
    {
      icon: CheckCircle2,
      title: 'Integrações',
      desc: 'Conecta a pagamentos, emissão de notas e outros sistemas.'
    }
  ];

  return (
    <section id="features" className="py-16 sm:py-24 bg-primary/10 backdrop-blur">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-primary">Funcionalidades</h2>
          <p className="mt-3 max-w-2xl mx-auto text-white/90">Tudo que você precisa para operar seu hotel com eficiência e encantar hóspedes.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {features.map(({ icon: Icon, title, desc }) => (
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
