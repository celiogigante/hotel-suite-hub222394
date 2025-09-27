import { Navbar } from '@/components/layout/Navbar';
import { HeroSection } from '@/components/sections/HeroSection';
import { RoomsSection } from '@/components/sections/RoomsSection';
import { ReservationForm } from '@/components/forms/ReservationForm';
import { Footer } from '@/components/layout/Footer';
import { GallerySection } from '@/components/sections/GallerySection';
import hotelHero from '@/assets/hotel-hero.jpg';

const Index = () => {
  return (
    <div className="min-h-screen relative">
      {/* Global fixed background */}
      <div
        className="fixed inset-0 -z-10 bg-center bg-cover bg-no-repeat md:bg-fixed"
        style={{ backgroundImage: `url(${hotelHero})` }}
      >
        <div className="absolute inset-0 bg-gradient-overlay" />
      </div>

      <Navbar />
      <main>
        <HeroSection />
        <RoomsSection />
        <section id="reservation">
          <ReservationForm />
        </section>
        <GallerySection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
