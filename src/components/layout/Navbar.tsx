import { useState } from 'react';
import { Menu, X, User, Calendar, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { useScrollTo } from '@/hooks/useScrollTo';

export const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { scrollToSection } = useScrollTo();

  return (
    <nav className="fixed top-0 w-full z-50 bg-card/95 backdrop-blur-lg shadow-elegant transition-elegant">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-hero rounded-md"></div>
            <span className="text-xl font-bold text-gradient">Hotel Reservas</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8">
            <Link to="/" className="text-foreground hover:text-primary transition-elegant">
              Início
            </Link>
            <Link to="/quartos" className="text-foreground hover:text-primary transition-elegant">
              Quartos
            </Link>
            <Link to="/sobre" className="text-foreground hover:text-primary transition-elegant">
              Sobre
            </Link>
            <Link to="/contato" className="text-foreground hover:text-primary transition-elegant">
              Contato
            </Link>
          </div>

          {/* Action Buttons */}
          <div className="hidden md:flex items-center space-x-4">
            <Button variant="ghost" size="sm">
              <User className="w-4 h-4 mr-2" />
              Entrar
            </Button>
            <Button 
              size="sm" 
              onClick={() => scrollToSection('reservation')}
              className="bg-primary hover:bg-primary-hover text-primary-foreground hover-scale"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Reservar
            </Button>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden">
            <div className="px-2 pt-2 pb-3 space-y-1 bg-card border-t border-border">
              <Link
                to="/"
                className="block px-3 py-2 text-foreground hover:text-primary transition-elegant"
                onClick={() => setIsMenuOpen(false)}
              >
                Início
              </Link>
              <Link
                to="/quartos"
                className="block px-3 py-2 text-foreground hover:text-primary transition-elegant"
                onClick={() => setIsMenuOpen(false)}
              >
                Quartos
              </Link>
              <Link
                to="/sobre"
                className="block px-3 py-2 text-foreground hover:text-primary transition-elegant"
                onClick={() => setIsMenuOpen(false)}
              >
                Sobre
              </Link>
              <Link
                to="/contato"
                className="block px-3 py-2 text-foreground hover:text-primary transition-elegant"
                onClick={() => setIsMenuOpen(false)}
              >
                Contato
              </Link>
              <div className="pt-4 space-y-2">
                <Button variant="ghost" size="sm" className="w-full justify-start">
                  <User className="w-4 h-4 mr-2" />
                  Entrar
                </Button>
                <Button 
                  size="sm" 
                  onClick={() => {
                    scrollToSection('reservation');
                    setIsMenuOpen(false);
                  }}
                  className="w-full bg-primary hover:bg-primary-hover text-primary-foreground hover-scale"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Reservar
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};