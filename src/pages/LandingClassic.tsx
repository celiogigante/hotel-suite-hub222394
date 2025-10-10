import Seo from '@/components/Seo';
import ChatLeadCapture from '@/components/landing/ChatLeadCapture';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle2, Globe2, MapPin, MessageSquare, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function LandingClassic() {
  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Sites para Hotéis com Reservas Diretas – 3 idiomas e WhatsApp"
        description="Criação de sites para hotéis com reservas diretas (sem comissão), 3 idiomas, WhatsApp e Google Maps. Rápido, moderno e otimizado para conversão."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />

      <main className="pt-0">
        {/* Abertura tipo conversa (fundo escuro) */}
        <section className="relative isolate">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(1200px_600px_at_50%_-200px,rgba(24,24,27,0.85),transparent_70%)]" />
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="grid lg:grid-cols-2 gap-10 items-center">
              <div>
                <p className="text-sm text-muted-foreground mb-2">Conversão • Confiança • Velocidade</p>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
                  Seu hotel ainda depende do Booking para receber reservas?
                </h1>
                <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
                  Então você está deixando dinheiro na mesa — e perdendo hóspedes todos os dias.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/demo" className="inline-flex">
                    <Button size="lg" className="bg-primary hover:bg-primary-hover text-primary-foreground">
                      Ver demonstração gratuita <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                  <a href="#chat" className="inline-flex">
                    <Button variant="outline" size="lg">Falar agora no WhatsApp</Button>
                  </a>
                </div>
                <div className="mt-4 text-sm text-muted-foreground">Implantação rápida • Suporte inclusos • Você mantém controle total</div>
              </div>

              {/* Bloco de chat simulado (estático) */}
              <div className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground"><MessageSquare className="w-4 h-4" /> Estilo chat — conversa natural</div>
                  <div className="max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow bg-muted">
                    <span className="font-medium">Você:</span> Deixa eu adivinhar... Você tem um ótimo hotel, as avaliações são boas, mas quase todas as reservas vêm de plataformas como Booking ou Trivago. Certo?
                  </div>
                  <div className="max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow bg-primary text-primary-foreground ml-auto">
                    <span className="font-medium">Dono do Hotel:</span> Sim! E ainda pago comissão em cada reserva. 😩
                  </div>
                  <div className="max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow bg-muted">
                    <span className="font-medium">Você:</span> Exato. E o pior: essas plataformas pegam os dados do seu hóspede e fazem ele reservar o próximo hotel deles, não o seu. Mas existe uma forma de mudar isso completamente — sem perder tempo e sem depender de programadores.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Benefícios claros e objetivos */}
        <section className="py-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <h2 className="text-3xl md:text-4xl font-bold">O que seu hotel ganha</h2>
              <p className="mt-3 text-muted-foreground">Benefícios diretos para conversão e operação.</p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-primary font-semibold"><ShieldCheck className="w-5 h-5" /> Reservas diretas</div>
                <p className="text-sm text-muted-foreground mt-2">Sem taxas de comissão. Você controla a relação com o hóspede.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-primary font-semibold"><Smartphone className="w-5 h-5" /> Site rápido e responsivo</div>
                <p className="text-sm text-muted-foreground mt-2">Moderno e otimizado para celular, do primeiro clique ao pagamento.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-primary font-semibold"><Globe2 className="w-5 h-5" /> 3 idiomas automáticos</div>
                <p className="text-sm text-muted-foreground mt-2">Português, Inglês e Espanhol — sem fricção para hóspedes estrangeiros.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-primary font-semibold"><MapPin className="w-5 h-5" /> WhatsApp e Google Maps</div>
                <p className="text-sm text-muted-foreground mt-2">Contato fácil e localização perfeita para aumentar conversões.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-primary font-semibold"><Sparkles className="w-5 h-5" /> Painel simples</div>
                <p className="text-sm text-muted-foreground mt-2">Acompanhe tudo em um só lugar, sem complicação.</p>
              </div>
              <div className="rounded-xl border bg-card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 text-primary font-semibold"><CheckCircle2 className="w-5 h-5" /> SEO otimizado</div>
                <p className="text-sm text-muted-foreground mt-2">Práticas modernas para você aparecer no Google e ser encontrado.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Oferta + CTA com chat */}
        <section className="py-16 sm:py-24 bg-primary/10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="text-3xl font-bold">Quer ver como seu hotel ficaria?</h3>
                <p className="mt-3 text-muted-foreground">Envie o nome do seu hotel e receba uma demonstração gratuita personalizada — sem compromisso.</p>
                <ul className="mt-4 space-y-2 text-muted-foreground">
                  <li>• Vagas limitadas para demonstrações gratuitas este mês</li>
                  <li>• Sem contrato fixo, suporte e hospedagem incluídos</li>
                </ul>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href="#chat" className="inline-flex"><Button size="lg">Quero ver meu site em 3 idiomas</Button></a>
                  <Link to="/demo" className="inline-flex"><Button variant="outline" size="lg">Ver demonstração gratuita</Button></Link>
                </div>
              </div>
              <div className="rounded-2xl border bg-card p-6 shadow-sm">
                <ChatLeadCapture />
              </div>
            </div>
          </div>
        </section>

        {/* Rodapé de confiança */}
        <section className="py-10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> Sem contrato fixo</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> Hospedagem e suporte incluídos</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> Você mantém controle total do site</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
