import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import Seo from '@/components/Seo';
import FeaturesSection from '@/components/sections/FeaturesSection';
import ChatLeadCapture from '@/components/landing/ChatLeadCapture';
import { Button } from '@/components/ui/button';
import { ArrowRight, MessageSquare, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Sistema para Hotéis - Cresça com tecnologia"
        description="Sistema completo para hotéis médios: reservas, front desk, pagamentos, relatórios e integrações. Projeto completo a partir de R$ 5.000."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <Navbar />
      <main className="pt-20">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(1200px_600px_at_50%_-200px,rgba(120,119,198,0.35),transparent_70%)]" />
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="grid lg:grid-cols-2 gap-10 items-center">
              <div>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
                  Sistema moderno para hotéis de porte médio
                </h1>
                <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
                  Gestione reservas, recepção, pagamentos, relatórios e integrações em um só lugar. Projeto completo a partir de <span className="font-semibold text-primary">R$ 5.000</span> e possibilidade de iniciar sem mensalidade.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href="/demo" className="inline-flex">
                    <Button size="lg" className="bg-primary hover:bg-primary-hover text-primary-foreground">
                      <PlayCircle className="w-5 h-5 mr-2" /> Ver demo
                    </Button>
                  </a>
                  <a href="#chat" className="inline-flex">
                    <Button variant="secondary" size="lg">
                      <MessageSquare className="w-5 h-5 mr-2" /> Falar agora
                    </Button>
                  </a>
                </div>
                <div className="mt-4 text-sm text-muted-foreground">Prazo típico de 2–4 semanas • Suporte e ajustes pós-entrega • Integrações com pagamentos, notificações, CMS</div>
              </div>
              <div className="rounded-2xl border bg-card p-4 shadow-sm">
                <ChatLeadCapture />
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <FeaturesSection />

        {/* Demo embutida */}
        <section className="py-16 sm:py-24">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <h2 className="text-3xl md:text-4xl font-bold">Veja na prática</h2>
              <p className="mt-3 text-muted-foreground">Explore a demo interativa diretamente abaixo.</p>
            </div>
            <div className="rounded-xl overflow-hidden border bg-card shadow-sm">
              <iframe src="/demo" title="Demonstração do sistema" className="w-full h-[720px]" loading="lazy" />
            </div>
          </div>
        </section>

        {/* Preços e CTA */}
        <section className="py-16 sm:py-24 bg-primary/10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="text-3xl font-bold">Projeto completo a partir de R$ 5.000</h3>
                <ul className="mt-4 space-y-2 text-muted-foreground">
                  <li>• Sem mensalidades iniciais</li>
                  <li>• Implementação sob medida para seu hotel</li>
                  <li>• Treinamento do time e suporte inicial</li>
                  <li>• Integrações com pagamentos, envio de notificações e painel administrativo</li>
                </ul>
              </div>
              <div className="rounded-2xl border bg-card p-6 shadow-sm">
                <p className="text-lg font-semibold">Pronto para conversar?</p>
                <p className="text-sm text-muted-foreground mt-1">Tire dúvidas e receba proposta personalizada pelo WhatsApp.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <a href="#chat" className="inline-flex">
                    <Button size="lg">
                      Iniciar conversa <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </a>
                  <Link to="/demo" className="inline-flex">
                    <Button variant="outline" size="lg">Abrir demo</Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
