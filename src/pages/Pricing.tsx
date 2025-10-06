import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import Seo from '@/components/Seo';

export default function Pricing() {
  const tiers = [
    { name: 'Essencial', price: 'R$ 199/mês', features: ['Reservas', 'Front Desk', 'Relatórios básicos', 'Atendimento por email'] },
    { name: 'Pro', price: 'R$ 399/mês', features: ['Tudo do Essencial', 'Pagamentos integrados', 'Relatórios avançados', 'Suporte WhatsApp'] },
    { name: 'Enterprise', price: 'Sob consulta', features: ['Onboarding dedicado', 'SLA e integrações sob demanda', 'Treinamento de equipe'] },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Preços - Hotel Modelo"
        description="Planos e preços transparentes para gestão hoteleira. Escolha o melhor para seu hotel."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <Navbar />
      <main className="pt-20 container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl md:text-4xl font-bold mb-4">Preços</h1>
        <p className="text-muted-foreground mb-10 max-w-2xl">Planos flexíveis conforme o tamanho do seu hotel e recursos necessários.</p>
        <div className="grid gap-6 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.name} className="rounded-xl border bg-card p-6 shadow-sm">
              <h3 className="text-xl font-semibold">{t.name}</h3>
              <p className="mt-2 text-3xl font-bold">{t.price}</p>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {t.features.map((f) => <li key={f}>• {f}</li>)}
              </ul>
              <div className="mt-6 flex gap-3">
                <Button onClick={() => (window.location.href = '/registro')}>Teste grátis</Button>
                <Button variant="outline" onClick={() => window.open('https://wa.me/5599999999999?text=Quero%20uma%20proposta','_blank')}>Solicitar proposta</Button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
