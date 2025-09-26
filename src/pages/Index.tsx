import { Navbar } from '@/components/layout/Navbar';
import { HeroSection } from '@/components/sections/HeroSection';
import { RoomsSection } from '@/components/sections/RoomsSection';
import { ReservationForm } from '@/components/forms/ReservationForm';
import { Footer } from '@/components/layout/Footer';
import { GallerySection } from '@/components/sections/GallerySection';

const Index = () => {
  return (
    <div className="min-h-screen">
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
