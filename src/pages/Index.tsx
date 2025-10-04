import { Navbar } from '@/components/layout/Navbar';
import { HeroSection } from '@/components/sections/HeroSection';
import { RoomsSection } from '@/components/sections/RoomsSection';
import { ReservationForm } from '@/components/forms/ReservationForm';
import { Footer } from '@/components/layout/Footer';
import { GallerySection } from '@/components/sections/GallerySection';
import ReviewsSection from '@/components/sections/ReviewsSection';
import LocationSection from '@/components/sections/LocationSection';
import { useHeroImage } from '@/hooks/useHeroImage';

const Index = () => {
  const { heroUrl } = useHeroImage();
  const backgroundStyle = heroUrl?.trim() ? { backgroundImage: `url(${heroUrl.trim()})` } : undefined;

  return (
    <div className="min-h-screen relative">
      <div
        className="fixed inset-0 -z-10 bg-neutral-950 bg-center bg-cover bg-no-repeat md:bg-fixed"
        style={backgroundStyle}
      >
        <div className="absolute inset-0 bg-gradient-overlay" />
      </div>

      <Navbar />
      <main>
        <HeroSection imageUrl={heroUrl} />
        <RoomsSection />
        <section id="reservation">
          <ReservationForm />
        </section>
        <GallerySection />
        <ReviewsSection />
        <LocationSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
