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
        <p className="text-muted-foreground mb-8 max-w-2xl">As opções de demonstração foram movidas para a página de vendas.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => (window.location.href = '/landingpage')}>Ir para a Landing Page</Button>
          <Button variant="secondary" onClick={() => (window.location.href = '/')}>Ver site modelo</Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
