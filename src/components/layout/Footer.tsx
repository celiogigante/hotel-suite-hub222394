import { useEffect, useState } from 'react';
import { MapPin, Phone, Mail, Instagram, Facebook, Twitter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
const defaultLogo = "https://ik.imagekit.io/57fvst8pg/gallery/Gemini_Generated_Image_zfto7ezfto7ezfto.png?updatedAt=1759795352847";

export const Footer = () => {
  const { hotelId } = useHotel();
  const [logoUrl, setLogoUrl] = useState<string>(defaultLogo);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!hotelId) { if (active) setLogoUrl(defaultLogo); return; }
      try {
        const res = await functionsApi.getHotelSettings(hotelId);
        const u = (res as any)?.data?.logo_url;
        if (active) setLogoUrl(typeof u === 'string' && u.trim() ? u.trim() : defaultLogo);
      } catch {
        if (active) setLogoUrl(defaultLogo);
      }
    };
    load();
    return () => { active = false; };
  }, [hotelId]);
  return (
    <footer className="bg-secondary text-secondary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div>
            <div className="flex items-center space-x-2 mb-6">
              <img src={logoUrl} alt="Hotel Modelo" className="h-8 w-auto" />
              <span className="sr-only">Hotel Modelo</span>
            </div>
            <p className="text-secondary-foreground/80 mb-6">
              Sua experiência de luxo e conforto começa aqui. 
              Hotel 5 estrelas com localização privilegiada.
            </p>
            <div className="flex space-x-4">
              <Button variant="ghost" size="sm" className="text-secondary-foreground/80 hover:text-primary">
                <Facebook className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm" className="text-secondary-foreground/80 hover:text-primary">
                <Instagram className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm" className="text-secondary-foreground/80 hover:text-primary">
                <Twitter className="w-5 h-5" />
              </Button>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-semibold mb-6">Links Rápidos</h3>
            <ul className="space-y-3">
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Início
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Quartos & Suítes
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Serviços
                </a>
              </li>
              <li>
                <a href="/galeria" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Galeria
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Contato
                </a>
              </li>
            </ul>
          </div>

          {/* Services */}
          <div>
            <h3 className="text-lg font-semibold mb-6">Serviços</h3>
            <ul className="space-y-3">
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Spa & Wellness
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Restaurante
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Piscina
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Academia
                </a>
              </li>
              <li>
                <a href="#" className="text-secondary-foreground/80 hover:text-primary transition-elegant">
                  Eventos
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-lg font-semibold mb-6">Contato</h3>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <MapPin className="w-5 h-5 text-primary mt-1" />
                <div>
                  <p className="text-secondary-foreground/80">
                    Av. Beira Mar, 1234<br />
                    Copacabana - Rio de Janeiro
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Phone className="w-5 h-5 text-primary" />
                <p className="text-secondary-foreground/80">
                  (11) 99999-9999
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <Mail className="w-5 h-5 text-primary" />
                <p className="text-secondary-foreground/80">
                  contato@hotelmodelo.com
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-secondary-foreground/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-secondary-foreground/60 text-sm">
              © 2024 Hotel Modelo. Todos os direitos reservados.
            </p>
            <div className="flex space-x-6 mt-4 md:mt-0">
              <a href="#" className="text-secondary-foreground/60 hover:text-primary text-sm transition-elegant">
                Política de Privacidade
              </a>
              <a href="#" className="text-secondary-foreground/60 hover:text-primary text-sm transition-elegant">
                Termos de Uso
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
