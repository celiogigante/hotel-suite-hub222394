import { Button } from '@/components/ui/button';
import React from 'react';
import { Star, MapPin, Calendar, ChevronDown } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/button';

type HeroSectionProps = {
  imageUrl?: string | null;
};

export const HeroSection = ({ imageUrl }: HeroSectionProps) => {
  const { t } = useI18n();

  const scrollToReservation = () => {
    const element = document.getElementById('reservation');
    element?.scrollIntoView({ behavior: 'smooth' });
  };

  const heroImage = imageUrl?.trim() ? imageUrl.trim() : undefined;

  return (
    <section className="relative min-h-[100svh] md:h-screen flex items-center justify-center overflow-hidden bg-neutral-950">
      {heroImage ? (
        <img
          src={heroImage}
          alt={t('hero.fiveStars')}
          className="absolute inset-0 w-full h-full object-cover block md:hidden"
          loading="eager"
          fetchPriority="high"
        />
      ) : (
        <div className="absolute inset-0 block md:hidden bg-neutral-950" aria-hidden="true" />
      )}

      {heroImage ? (
        <div
          className="absolute inset-0 hidden md:block bg-center bg-cover bg-no-repeat md:bg-fixed"
          style={{ backgroundImage: `url(${heroImage})` }}
        />
      ) : (
        <div className="absolute inset-0 hidden md:block bg-neutral-950" aria-hidden="true" />
      )}

      <div className="absolute inset-0 bg-gradient-overlay" />

      <div className="relative z-10 text-center text-white px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="flex items-center justify-center mb-6">
          <div className="flex items-center space-x-1">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-5 h-5 fill-primary text-primary" />
            ))}
          </div>
          <span className="ml-2 text-lg">{t('hero.fiveStars')}</span>
        </div>

        <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
          {t('hero.title1')}
          <span className="block text-primary">{t('hero.title2')}</span>
        </h1>

        <p className="text-xl md:text-2xl mb-8 text-white/90 max-w-2xl mx-auto">
          {t('hero.subtitle')}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8">
          <div className="flex items-center text-white/80">
            <MapPin className="w-5 h-5 mr-2" />
            <span>{t('hero.premiumLocation')}</span>
          </div>
          <div className="hidden sm:block w-px h-6 bg-primary/40"></div>
          <div className="flex items-center text-white/80">
            <Calendar className="w-5 h-5 mr-2" />
            <span>{t('hero.allYear')}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            size="lg"
            onClick={scrollToReservation}
            className="bg-primary hover:bg-primary-hover text-primary-foreground shadow-gold transition-bounce hover-scale"
          >
            <Calendar className="w-5 h-5 mr-2" />
            {t('hero.reserveNow')}
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => { window.location.href = '/quartos'; }}
            className="bg-transparent border-primary/40 text-white hover:text-white hover:bg-primary/15 transition-bounce"
          >
            {t('hero.viewRooms')}
          </Button>
        </div>
      </div>

      <div className="absolute bottom-8 inset-x-0 flex justify-center animate-bounce pointer-events-none">
        <div className="flex flex-col items-center gap-2 text-white/80">
          <span className="text-sm">{t('hero.scrollDown')}</span>
          <ChevronDown className="w-5 h-5" />
        </div>
      </div>
    </section>
  );
};
