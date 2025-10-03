import { useEffect, useState } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { HeroSection } from '@/components/sections/HeroSection';
import { RoomsSection } from '@/components/sections/RoomsSection';
import { ReservationForm } from '@/components/forms/ReservationForm';
import { Footer } from '@/components/layout/Footer';
import { GallerySection } from '@/components/sections/GallerySection';
import ReviewsSection from '@/components/sections/ReviewsSection';
import LocationSection from '@/components/sections/LocationSection';
import hotelHero from '@/assets/hotel-hero.jpg';

const Index = () => {
  const [heroBg, setHeroBg] = useState<string>(hotelHero as string);
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem('admin_settings') || '{}');
      const orig: string | undefined = s.heroImageOriginalUrl;
      const webp = (u: string) => {
        if (!u) return u;
        if (u.includes('imagekit.io') && !/([?&])tr=/.test(u)) {
          const sep = u.includes('?') ? '&' : '?';
          return `${u}${sep}tr=f-webp,q-90`;
        }
        return u;
      };
      const url = s.heroImageUrl || (orig ? webp(orig) : '');
      if (url) setHeroBg(url);
    } catch {}
  }, []);
  return (
    <div className="min-h-screen relative">
      {/* Global fixed background */}
      <div
        className="fixed inset-0 -z-10 bg-center bg-cover bg-no-repeat md:bg-fixed"
        style={{ backgroundImage: `url(${heroBg})` }}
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
        <ReviewsSection />
        <LocationSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
