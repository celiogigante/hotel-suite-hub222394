import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import FAQSection from '@/components/sections/FAQSection';
import Seo from '@/components/Seo';

export default function FAQ() {
  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Perguntas Frequentes - Hotel Modelo"
        description="Tire dúvidas sobre testes, suporte, cancelamento, preços e segurança de dados."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <Navbar />
      <main className="pt-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-4">Perguntas Frequentes</h1>
          <p className="text-muted-foreground mb-10 max-w-2xl">Encontre respostas rápidas sobre a plataforma.</p>
        </div>
        <FAQSection />
      </main>
      <Footer />
    </div>
  );
}
