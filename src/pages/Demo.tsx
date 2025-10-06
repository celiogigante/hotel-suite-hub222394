import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import Seo from '@/components/Seo';

export default function Demo() {
  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Demonstração - Hotel Modelo"
        description="Veja como o sistema funciona na prática e entenda como podemos ajudar seu hotel."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <Navbar />
      <main className="pt-20 container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl md:text-4xl font-bold mb-4">Demonstração</h1>
        <p className="text-muted-foreground mb-8 max-w-2xl">Agende uma demonstração guiada ou inicie um teste gratuito para explorar o sistema agora mesmo.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => (window.location.href = '/registro')}>Iniciar teste gratuito</Button>
          <Button variant="outline" onClick={() => window.open('https://wa.me/5599999999999?text=Quero%20agendar%20uma%20demonstra%C3%A7%C3%A3o','_blank')}>Agendar via WhatsApp</Button>
          <Button variant="secondary" onClick={() => (window.location.href = '/contato')}>Fale conosco</Button>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border bg-card p-6">
            <h3 className="font-semibold text-lg">Tour do Painel</h3>
            <p className="text-sm text-muted-foreground mt-2">Veja como acompanhar reservas, ocupação e indicadores em tempo real.</p>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <h3 className="font-semibold text-lg">Fluxo de Reservas</h3>
            <p className="text-sm text-muted-foreground mt-2">Do pedido à confirmação, entenda o passo a passo sem fricção.</p>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <h3 className="font-semibold text-lg">Integrações</h3>
            <p className="text-sm text-muted-foreground mt-2">Pagamentos, relatórios e automações que aceleram sua operação.</p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
