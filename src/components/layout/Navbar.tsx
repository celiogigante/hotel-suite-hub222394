import { useEffect, useState } from 'react';
import { Menu, X, User, Calendar, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { useScrollTo } from '@/hooks/useScrollTo';
import { supabase } from '@/integrations/supabase/client';
const logo = "https://ik.imagekit.io/57fvst8pg/gallery/hotelmodelo%20logo.png?updatedAt=1759790940570";

export const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const { scrollToSection } = useScrollTo();

  useEffect(() => {
    let mounted = true;
    const isUserAdmin = (u: any) => !!u && (
      ((u.app_metadata as any)?.role === 'admin') || 
      ((u.app_metadata as any)?.roles && Array.isArray((u.app_metadata as any).roles) && (u.app_metadata as any).roles.includes('admin')) ||
      u.id === 'cc141dbd-1eed-40d3-b1cc-33283ce2ea70'
    );
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const user = data.user;
      setIsAuthenticated(!!user);
      setIsAdmin(isUserAdmin(user));
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setIsAuthenticated(!!user);
      setIsAdmin(isUserAdmin(user));
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <nav className="fixed top-0 w-full z-50 bg-primary/15 backdrop-blur-lg shadow-elegant transition-elegant border-b border-primary/20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="relative flex items-center space-x-2">
            <div aria-hidden="true" className="pointer-events-none absolute -inset-2 rounded-md bg-black/35 backdrop-blur-sm"></div>
            <img src={logo} alt="Hotel Modelo" className="relative h-8 w-auto drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]" />
            <span className="sr-only">Hotel Modelo</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8">
            <Link to="/" className="text-white hover:text-primary transition-elegant">Início</Link>
            <Link to="/funcionalidades" className="text-white hover:text-primary transition-elegant">Funcionalidades</Link>
            <Link to="/precos" className="text-white hover:text-primary transition-elegant">Preços</Link>
            <Link to="/quartos" className="text-white hover:text-primary transition-elegant">Quartos</Link>
            <Link to="/galeria" className="text-white hover:text-primary transition-elegant">Galeria</Link>
            <Link to="/faq" className="text-white hover:text-primary transition-elegant">FAQ</Link>
            <Link to="/sobre" className="text-white hover:text-primary transition-elegant">Sobre</Link>
            <Link to="/contato" className="text-white hover:text-primary transition-elegant">Contato</Link>
            {isAdmin && (
              <Link to="/admin" className="text-white hover:text-primary transition-elegant">Admin</Link>
            )}
          </div>

          {/* Action Buttons */}
          <div className="hidden md:flex items-center space-x-4">
            {!isAuthenticated ? (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="text-white hover:text-white hover:bg-white/10">
                    <User className="w-4 h-4 mr-2" />
                    Entrar
                  </Button>
                </Link>
                <Link to="/registro">
                  <Button size="sm" className="bg-primary hover:bg-primary-hover text-primary-foreground hover-scale">
                    Teste grátis
                  </Button>
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/conta">
                  <Button variant="ghost" size="sm">
                    <Settings className="w-4 h-4 mr-2" />
                    Conta
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => { await supabase.auth.signOut(); }}
                >
                  Sair
                </Button>
              </div>
            )}
            <Button
              size="sm"
              onClick={() => scrollToSection('reservation')}
              className="bg-secondary hover:bg-secondary-hover text-secondary-foreground hover-scale"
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
            <div className="px-2 pt-2 pb-3 space-y-1 bg-primary/10 border-t border-primary/20 backdrop-blur">
              <Link to="/" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Início</Link>
              <Link to="/funcionalidades" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Funcionalidades</Link>
              <Link to="/precos" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Preços</Link>
              <Link to="/quartos" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Quartos</Link>
              <Link to="/galeria" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Galeria</Link>
              <Link to="/faq" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>FAQ</Link>
              <Link to="/sobre" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Sobre</Link>
              <Link to="/contato" className="block px-3 py-2 text-white hover:text-primary transition-elegant" onClick={() => setIsMenuOpen(false)}>Contato</Link>
              <div className="pt-4 space-y-2">
                {!isAuthenticated ? (
                  <>
                    <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                      <Button variant="ghost" size="sm" className="w-full justify-start text-white hover:text-white hover:bg-white/10">
                        <User className="w-4 h-4 mr-2" />
                        Entrar
                      </Button>
                    </Link>
                    <Link to="/registro" onClick={() => setIsMenuOpen(false)}>
                      <Button size="sm" className="w-full justify-start bg-primary hover:bg-primary-hover text-primary-foreground">
                        Teste grátis
                      </Button>
                    </Link>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link to="/conta" onClick={() => setIsMenuOpen(false)}>
                      <Button variant="ghost" size="sm" className="w-full justify-start">
                        <Settings className="w-4 h-4 mr-2" />
                        Conta
                      </Button>
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" onClick={() => setIsMenuOpen(false)}>
                        <Button variant="ghost" size="sm" className="w-full justify-start">
                          Admin
                        </Button>
                      </Link>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start"
                      onClick={async () => {
                        await supabase.auth.signOut();
                        setIsMenuOpen(false);
                      }}
                    >
                      Sair
                    </Button>
                  </div>
                )}
                <Button
                  size="sm"
                  onClick={() => {
                    scrollToSection('reservation');
                    setIsMenuOpen(false);
                  }}
                  className="w-full bg-secondary hover:bg-secondary-hover text-secondary-foreground hover-scale"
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
