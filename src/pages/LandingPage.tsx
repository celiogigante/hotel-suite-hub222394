import Seo from '@/components/Seo';
import FeaturesSection from '@/components/sections/FeaturesSection';
import ChatLeadCapture from '@/components/landing/ChatLeadCapture';
import { Button } from '@/components/ui/button';
import { ArrowRight, MessageSquare, PlayCircle, LogIn, Shield } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export default function LandingPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const adminLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'admin@hotelmodelo.com',
        password: 'admin5',
      });
      if (error) throw error;
      navigate('/admin', { replace: true });
    } catch (e: any) {
      toast({ title: 'Falha no login admin', description: e?.message || 'Tente novamente.', variant: 'destructive' });
    }
  };

  const clientLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'celiommn3@gmail.com',
        password: 'machado10',
      });
      if (error) throw error;
      navigate('/conta', { replace: true });
    } catch (e: any) {
      toast({ title: 'Falha no login do cliente', description: e?.message || 'Tente novamente.', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Sistema para Hotéis - Cresça com tecnologia"
        description="Sistema completo para hotéis médios: reservas, front desk, pagamentos, relatórios e integrações."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <main className="pt-0">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(1200px_600px_at_50%_-200px,rgba(120,119,198,0.35),transparent_70%)]" />
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="grid lg:grid-cols-2 gap-10 items-center">
              <div>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
                  Mais reservas, menos trabalho: seu hotel no automático
                </h1>
                <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
                  Aumente a ocupação e reduza tarefas operacionais com um sistema que centraliza reservas, recepção, pagamentos e relatórios. Implantação rápida, sem mensalidade inicial.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/" className="inline-flex">
                    <Button size="lg" className="bg-primary hover:bg-primary-hover text-primary-foreground">
                      <PlayCircle className="w-5 h-5 mr-2" /> Ver site modelo
                    </Button>
                  </Link>
                  <Link to="/registro" className="inline-flex">
                    <Button variant="secondary" size="lg">
                      <PlayCircle className="w-5 h-5 mr-2" /> Testar sistema
                    </Button>
                  </Link>
                </div>
                <div className="mt-4 text-sm text-muted-foreground">Prazo típico de 2–4 semanas • Suporte e ajustes pós-entrega • Integrações com pagamentos, notificações, CMS</div>
              </div>
              <div className="rounded-2xl border bg-card p-4 shadow-sm">
                <ChatLeadCapture />
              </div>
            </div>
          </div>
        </section>

        {/* CTA principal: ver modelo + testar + logins rápidos */}
        <section className="py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl border bg-card shadow-sm p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
                <p className="text-sm text-muted-foreground">Veja o site modelo e teste o sistema em 5 minutos</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/" className="inline-flex">
                  <Button size="lg" className="bg-primary hover:bg-primary-hover text-primary-foreground">
                    <PlayCircle className="w-5 h-5 mr-2" /> Abrir site modelo
                  </Button>
                </Link>
                <Link to="/demo" className="inline-flex">
                  <Button variant="secondary" size="lg">
                    <PlayCircle className="w-5 h-5 mr-2" /> Testar sistema
                  </Button>
                </Link>
              </div>
              <div className="mt-6 grid sm:grid-cols-2 gap-3">
                <Button onClick={adminLogin} className="justify-start">
                  <Shield className="w-4 h-4 mr-2" /> Entrar no Painel Admin (login automático)
                </Button>
                <Button variant="outline" onClick={clientLogin} className="justify-start">
                  <LogIn className="w-4 h-4 mr-2" /> Entrar como Cliente (login automático)
                </Button>
              </div>
              <div className="mt-3 text-xs text-muted-foreground">
                Admin: admin@hotelmodelo.com / admin5 • Cliente: celiommn3@gmail.com / machado10
              </div>
            </div>
          </div>
        </section>

        {/* Bloco de demonstração (opções transferidas de /demo) */}
        <section className="py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <h2 className="text-3xl md:text-4xl font-bold">Demonstração</h2>
              <p className="mt-3 text-muted-foreground">Escolha como prefere explorar.</p>
            </div>
            <div className="flex flex-wrap gap-3 justify-center mb-10">
              <Link to="/registro"><Button>Iniciar teste gratuito</Button></Link>
              <a href="#chat" className="inline-flex"><Button variant="outline">Agendar via WhatsApp</Button></a>
              <Link to="/contato"><Button variant="secondary">Fale conosco</Button></Link>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <h3 className="font-semibold text-lg">Tour do Painel</h3>
                <p className="text-sm text-muted-foreground mt-2">Veja como acompanhar reservas, ocupação e indicadores em tempo real.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <h3 className="font-semibold text-lg">Fluxo de Reservas</h3>
                <p className="text-sm text-muted-foreground mt-2">Do pedido à confirmação, entenda o passo a passo sem fricção.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <h3 className="font-semibold text-lg">Integrações</h3>
                <p className="text-sm text-muted-foreground mt-2">Pagamentos, relatórios e automações que aceleram sua operação.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <FeaturesSection />


        {/* Preços e CTA */}
        <section className="py-16 sm:py-24 bg-primary/10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="text-3xl font-bold">Implantação rápida, sem mensalidade inicial</h3>
                <ul className="mt-4 space-y-2 text-muted-foreground">
                  <li>• Comece sem mensalidade inicial</li>
                  <li>• Implantação em 2–4 semanas, sob medida para seu hotel</li>
                  <li>• Treinamento do time e suporte próximo</li>
                  <li>• Integrações de pagamentos, notificações e painel administrativo</li>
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
                  <a href="#chat" className="inline-flex">
                    <Button variant="outline" size="lg">Falar com especialista</Button>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
