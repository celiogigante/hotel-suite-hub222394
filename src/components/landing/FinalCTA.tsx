import { ArrowRight, ShieldCheck, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function FinalCTA() {
  return (
    <section className="py-16 sm:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border bg-card p-8 shadow-sm">
          <h3 className="text-2xl md:text-3xl font-bold">Quero te mostrar seu site em 3 idiomas</h3>
          <p className="mt-2 text-muted-foreground">Envie o nome do seu hotel e receba uma demonstração gratuita personalizada — sem compromisso.</p>
          <div className="mt-4">
            <a href="#chat" className="inline-flex">
              <Button size="lg" className="bg-primary hover:bg-primary-hover text-primary-foreground">
                Quero ver minha demonstração <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </a>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Sem contrato fixo</div>
            <div className="flex items-center gap-2"><Check className="w-4 h-4" /> Hospedagem e suporte incluídos</div>
            <div className="flex items-center gap-2"><Check className="w-4 h-4" /> Você mantém controle total</div>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">Vagas limitadas para demonstrações gratuitas este mês.</div>
        </div>
      </div>
    </section>
  );
}
