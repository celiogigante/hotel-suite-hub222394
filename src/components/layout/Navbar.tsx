import { useEffect, useState } from 'react';
import { Menu, X, User, Calendar, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useScrollTo } from '@/hooks/useScrollTo';
import { supabase } from '@/integrations/supabase/client';
import { useHotel } from '@/hooks/useHotel';
import { useToast } from '@/hooks/use-toast';
import functionsApi from '@/lib/functionsApi';
import LanguageSwitcher from '@/components/layout/LanguageSwitcher';
const defaultLogo = "https://ik.imagekit.io/57fvst8pg/gallery/Gemini_Generated_Image_zfto7ezfto7ezfto.png?updatedAt=1759795352847";

export const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const { scrollToSection } = useScrollTo();
  const { hotelId } = useHotel();
  const [logoUrl, setLogoUrl] = useState<string>(defaultLogo);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const handleAdminQuickLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'admin@hotelmodelo.com',
        password: 'admin5',
      });
      if (error) throw error;
      navigate('/admin', { replace: true });
    } catch (e: any) {
      toast({ title: 'Falha no login automático', description: e?.message || 'Tente entrar manualmente.', variant: 'destructive' });
    }
  };

  const handleClientQuickLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'celiommn3@gmail.com',
        password: 'machado10',
      });
      if (error) throw error;
      navigate('/conta', { replace: true });
    } catch (e: any) {
      toast({ title: 'Falha no login automático', description: e?.message || 'Tente entrar manualmente.', variant: 'destructive' });
    }
  };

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
    <nav className="fixed top-0 w-full z-50 bg-neutral-950/70 backdrop-blur-lg shadow-elegant transition-elegant border-b border-white/10">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo + Voltar */}
          <div className="relative flex items-center space-x-2">
            <Link to="/" className="relative flex items-center space-x-2">
              <img src={logoUrl} alt="Hotel Modelo" className="relative h-8 w-auto" />
              <span className="sr-only">Hotel Modelo</span>
            </Link>
            {location.pathname !== '/' && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-2 text-white hover:text-white hover:bg-white/10"
                onClick={() => navigate('/')}
              >
                Voltar
              </Button>
            )}
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8 text-white">
            <Link to="/" className="text-white hover:text-white transition-elegant">Início</Link>
            <Link to="/funcionalidades" className="text-white hover:text-white transition-elegant">Funcionalidades</Link>
            <Link to="/precos" className="text-white hover:text-white transition-elegant">Preços</Link>
            <Link to="/quartos" className="text-white hover:text-white transition-elegant">Quartos</Link>
            <Link to="/galeria" className="text-white hover:text-white transition-elegant">Galeria</Link>
            <Link to="/faq" className="text-white hover:text-white transition-elegant">FAQ</Link>
            <Link to="/sobre" className="text-white hover:text-white transition-elegant">Sobre</Link>
            <Link to="/contato" className="text-white hover:text-white transition-elegant">Contato</Link>
            {isAdmin && (
              <Link to="/admin" className="text-white hover:text-white transition-elegant">Admin</Link>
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
                <Button
                  size="sm"
                  className="bg-primary hover:bg-primary-hover text-primary-foreground hover-scale"
                  onClick={handleAdminQuickLogin}
                >
                  Ver painel admin
                </Button>
                <Button
                  size="sm"
                  className="bg-primary hover:bg-primary-hover text-primary-foreground hover-scale"
                  onClick={handleClientQuickLogin}
                >
                  Ver painel cliente
                </Button>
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
            <LanguageSwitcher />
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
              aria-label={isMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="text-white hover:bg-white/10 focus-visible:ring-white"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden">
            <div className="px-2 pt-2 pb-3 space-y-1 bg-neutral-950/70 border-t border-white/10 backdrop-blur">
              <Link to="/" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Início</Link>
              <Link to="/funcionalidades" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Funcionalidades</Link>
              <Link to="/precos" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Preços</Link>
              <Link to="/quartos" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Quartos</Link>
              <Link to="/galeria" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Galeria</Link>
              <Link to="/faq" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>FAQ</Link>
              <Link to="/sobre" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Sobre</Link>
              <Link to="/contato" className="block px-3 py-2 text-white hover:text-white transition-elegant" onClick={() => setIsMenuOpen(false)}>Contato</Link>
              <div className="pt-4 space-y-2">
                {!isAuthenticated ? (
                  <>
                    <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                      <Button variant="ghost" size="sm" className="w-full justify-start text-white hover:text-white hover:bg-white/10">
                        <User className="w-4 h-4 mr-2" />
                        Entrar
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      className="w-full justify-start bg-primary hover:bg-primary-hover text-primary-foreground"
                      onClick={async () => {
                        await handleAdminQuickLogin();
                        setIsMenuOpen(false);
                      }}
                    >
                      Ver painel admin
                    </Button>
                    <Button
                      size="sm"
                      className="w-full justify-start bg-primary hover:bg-primary-hover text-primary-foreground"
                      onClick={async () => {
                        await handleClientQuickLogin();
                        setIsMenuOpen(false);
                      }}
                    >
                      Ver painel cliente
                    </Button>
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
                <LanguageSwitcher />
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
