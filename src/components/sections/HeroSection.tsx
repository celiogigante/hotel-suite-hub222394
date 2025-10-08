import { Calendar, MapPin, Star, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

type HeroSectionProps = {
  imageUrl?: string | null;
};

export const HeroSection = ({ imageUrl }: HeroSectionProps) => {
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
          alt="Hero"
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
          <span className="ml-2 text-lg">Hotel 5 Estrelas</span>
        </div>

        <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
          Experiência
          <span className="block text-primary">Inesquecível</span>
        </h1>

        <p className="text-xl md:text-2xl mb-8 text-white/90 max-w-2xl mx-auto">
          Desfrute do máximo em luxo e conforto. Quartos elegantes, serviço excepcional
          e localização privilegiada para suas férias perfeitas.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8">
          <div className="flex items-center text-white/80">
            <MapPin className="w-5 h-5 mr-2" />
            <span>Localização Premium</span>
          </div>
          <div className="hidden sm:block w-px h-6 bg-primary/40"></div>
          <div className="flex items-center text-white/80">
            <Calendar className="w-5 h-5 mr-2" />
            <span>Disponível Todo Ano</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            size="lg"
            onClick={scrollToReservation}
            className="bg-primary hover:bg-primary-hover text-primary-foreground shadow-gold transition-bounce hover-scale"
          >
            <Calendar className="w-5 h-5 mr-2" />
            Reservar Agora
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => { window.location.href = '/quartos'; }}
            className="bg-transparent border-primary/40 text-white hover:text-white hover:bg-primary/15 transition-bounce"
          >
            Ver Quartos
          </Button>
        </div>
      </div>

      <div className="absolute bottom-8 inset-x-0 flex justify-center animate-bounce pointer-events-none">
        <div className="flex flex-col items-center gap-2 text-white/80">
          <span className="text-sm">Role para baixo</span>
          <ChevronDown className="w-5 h-5" />
        </div>
      </div>
    </section>
  );
};
