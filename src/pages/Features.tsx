import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import FeaturesSection from '@/components/sections/FeaturesSection';
import Seo from '@/components/Seo';

export default function Features() {
  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Funcionalidades - Hotel Modelo"
        description="Conheça as funcionalidades do sistema: reservas, front desk, pagamentos, relatórios, integrações e mais."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <Navbar />
      <main className="pt-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-4">Funcionalidades</h1>
          <p className="text-muted-foreground mb-10 max-w-2xl">A plataforma para gestão hoteleira que centraliza operações e simplifica o dia a dia do seu time.</p>
        </div>
        <FeaturesSection />
      </main>
      <Footer />
    </div>
  );
}
