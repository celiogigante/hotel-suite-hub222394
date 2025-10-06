import { Navbar } from '@/components/layout/Navbar';
import { HeroSection } from '@/components/sections/HeroSection';
import { RoomsSection } from '@/components/sections/RoomsSection';
import { ReservationForm } from '@/components/forms/ReservationForm';
import { Footer } from '@/components/layout/Footer';
import { GallerySection } from '@/components/sections/GallerySection';
import ReviewsSection from '@/components/sections/ReviewsSection';
import LocationSection from '@/components/sections/LocationSection';
import { useHeroImage } from '@/hooks/useHeroImage';
import FeaturesSection from '@/components/sections/FeaturesSection';
import FAQSection from '@/components/sections/FAQSection';
import Seo from '@/components/Seo';
import Reveal from '@/components/ui/Reveal';

const Index = () => {
  const { heroUrl } = useHeroImage();
  const backgroundStyle = heroUrl?.trim() ? { backgroundImage: `url(${heroUrl.trim()})` } : undefined;

  return (
    <div className="min-h-screen relative">
      <Seo
        title="Hotel Modelo - Experiência Inesquecível"
        description="Hotel 5 estrelas com quartos de luxo, localização privilegiada e serviço excepcional. Reserve online e viva uma experiência inesquecível."
        ogImage={heroUrl || 'https://lovable.dev/opengraph-image-p98pqg.png'}
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <div
        className="fixed inset-0 -z-10 bg-neutral-950 bg-center bg-cover bg-no-repeat md:bg-fixed"
        style={backgroundStyle}
      >
        <div className="absolute inset-0 bg-gradient-overlay" />
      </div>

      <Navbar />
      <main>
        <HeroSection imageUrl={heroUrl} />
        <Reveal><FeaturesSection /></Reveal>
        <Reveal><RoomsSection /></Reveal>
        <section id="reservation">
          <Reveal><ReservationForm /></Reveal>
        </section>
        <Reveal><GallerySection /></Reveal>
        <Reveal><ReviewsSection /></Reveal>
        <Reveal><FAQSection /></Reveal>
        <Reveal><LocationSection /></Reveal>
      </main>
      <Footer />
    </div>
  );
};

export default Index;
