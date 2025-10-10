import React, { useEffect, useState, useRef } from 'react';
import { Menu, X, User, Calendar, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useScrollTo } from '@/hooks/useScrollTo';
import { supabase } from '@/integrations/supabase/client';
import { useHotel } from '@/hooks/useHotel';
import { useToast } from '@/hooks/use-toast';
import functionsApi from '@/lib/functionsApi';
import LanguageSwitcher from '@/components/layout/LanguageSwitcher';
import { useI18n } from '@/i18n';
const defaultLogo = "https://ik.imagekit.io/57fvst8pg/gallery/Gemini_Generated_Image_zfto7ezfto7ezfto.png?updatedAt=1759795352847";

export const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const { scrollToSection } = useScrollTo();
  const { hotelId } = useHotel();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoScalePercent, setLogoScalePercent] = useState<number>(100);
  const [showLoginOptions, setShowLoginOptions] = useState(false);
  const loginRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { t } = useI18n();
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
      if (!hotelId) {
        if (active) {
          setLogoUrl(null);
        }
        return;
      }
      try {
        const [res, integ] = await Promise.all([
          functionsApi.getHotelSettings(hotelId),
          functionsApi.getIntegrationSettings({ hotel_id: hotelId, provider: 'imagekit' as any }),
        ]);
        const u = (res as any)?.data?.logo_url;
        const finalUrl = typeof u === 'string' && u.trim() ? u.trim() : defaultLogo;
        if (active) setLogoUrl(finalUrl);
        const row = Array.isArray((integ as any)?.data) ? (integ as any).data[0] : (Array.isArray(integ) ? integ[0] : (integ as any)?.data);
        const cfg = row && row.config ? (typeof row.config === 'string' ? JSON.parse(row.config) : row.config) : {};
        const pct = Number(cfg?.logoScalePercent) || 100;
        if (active) setLogoScalePercent(pct);
      } catch {
        if (active) setLogoUrl(defaultLogo);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [hotelId]);

  useEffect(() => {
    let mounted = true;
    const isUserAdmin = (u: any) =>
      !!u &&
      (((u.app_metadata as any)?.role === 'admin') ||
        ((u.app_metadata as any)?.roles && Array.isArray((u.app_metadata as any).roles) && (u.app_metadata as any).roles.includes('admin')) ||
        u.id === 'cc141dbd-1eed-40d3-b1cc-33283ce2ea70');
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

  useEffect(() => {
    const onLogo = (e: any) => {
      const u = e?.detail;
      if (typeof u === 'string' && u.trim()) {
        setLogoUrl((prev) => (prev === u.trim() ? prev : u.trim()));
      }
    };
    const onScale = (e: any) => {
      const v = Number(e?.detail);
      if (!Number.isNaN(v)) setLogoScalePercent(v);
    };
    window.addEventListener('hotelLogoUpdated', onLogo as EventListener);
    window.addEventListener('hotelLogoScaleUpdated', onScale as EventListener);
    return () => {
      window.removeEventListener('hotelLogoUpdated', onLogo as EventListener);
      window.removeEventListener('hotelLogoScaleUpdated', onScale as EventListener);
    };
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!loginRef.current) return;
      if (!(e.target instanceof Node)) return;
      if (!loginRef.current.contains(e.target)) {
        setShowLoginOptions(false);
      }
    }
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const logoHeight = Math.max(8, Math.round(32 * (logoScalePercent / 100)));
  const navStyle = {
    background: "var(--navbar-background-color, hsl(var(--navbar-background, var(--background)) / 0.92))",
    borderColor: "var(--navbar-border-color, hsl(var(--navbar-border, var(--border)) / 0.15))",
    color: "var(--navbar-foreground-color, hsl(var(--navbar-foreground, var(--foreground))))",
    '--foreground-color': "var(--navbar-foreground-color, hsl(var(--navbar-foreground, var(--foreground))))",
    '--border-color': "var(--navbar-border-color, hsl(var(--navbar-border, var(--border))))",
  } as React.CSSProperties;

  return (
    <nav className="fixed top-0 w-full z-50 backdrop-blur-lg shadow-elegant transition-elegant border-b" style={navStyle}>
      <div className="container relative mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo + Voltar */}
          <div className="relative flex items-center space-x-2">
            <Link to="/" className="relative flex items-center space-x-2">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Hotel Modelo"
                  className="relative w-auto object-contain"
                  style={{ height: `${logoHeight}px`, maxHeight: `${logoHeight}px` }}
                  loading="eager"
                  {...{'fetchpriority': 'high'}}
                />
              ) : null}
              <span className="sr-only">Hotel Modelo</span>
            </Link>
            {location.pathname !== '/' && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-2 hover:bg-white/10"
                onClick={() => navigate('/')}
              >
                {t('navbar.back')}
              </Button>
            )}
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <Link to="/quartos" className="text-white hover:text-white transition-elegant">{t('navbar.rooms')}</Link>
            <Link to="/galeria" className="text-white hover:text-white transition-elegant">{t('navbar.gallery')}</Link>
            <Link to="/sobre" className="text-white hover:text-white transition-elegant">{t('navbar.about')}</Link>
            <Link to="/contato" className="text-white hover:text-white transition-elegant">{t('navbar.contact')}</Link>
            {isAdmin && (
              <Link to="/admin" className="text-white hover:text-white transition-elegant">{t('navbar.admin')}</Link>
            )}
          </div>

          {/* Action Buttons */}
          <div className="hidden md:flex items-center gap-4">
            {!isAuthenticated ? (
              <>
                <div className="relative" ref={loginRef}>
                  <Button variant="ghost" size="sm" className="hover:text-inherit hover:bg-white/10" onClick={() => setShowLoginOptions(!showLoginOptions)}>
                    <User className="w-4 h-4 mr-2" />
                    {t('navbar.login')}
                  </Button>

                  {showLoginOptions && (
                    <div className="absolute right-0 mt-2 w-56 bg-neutral-900 border border-white/10 rounded-md shadow-lg p-2 z-50" style={{ '--foreground-color': "var(--navbar-foreground-color, hsl(var(--navbar-foreground, var(--foreground))))", '--border-color': "var(--navbar-border-color, hsl(var(--navbar-border, var(--border))))" }}>
                      <Link to="/login" onClick={() => setShowLoginOptions(false)}>
                        <Button variant="ghost" size="sm" className="w-full justify-start hover:bg-white/5">{t('navbar.login')}</Button>
                      </Link>
                      <Button size="sm" className="w-full justify-start bg-primary hover:bg-primary-hover text-primary-foreground mt-2" onClick={async () => { await handleAdminQuickLogin(); setShowLoginOptions(false); }}>{t('navbar.viewAdmin')}</Button>
                      <Button size="sm" className="w-full justify-start bg-primary hover:bg-primary-hover text-primary-foreground mt-2" onClick={async () => { await handleClientQuickLogin(); setShowLoginOptions(false); }}>{t('navbar.viewClient')}</Button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/conta">
                  <Button variant="ghost" size="sm" className="hover:text-inherit">
                    <Settings className="w-4 h-4 mr-2" />
                    {t('navbar.account')}
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/50 bg-white text-neutral-900 hover:bg-white/90"
                  onClick={async () => { await supabase.auth.signOut(); }}
                >
                  {t('navbar.logout')}
                </Button>
              </div>
            )}

            <Button variant="secondary" size="sm" onClick={() => scrollToSection('reservation')} className="text-yellow-400 hover-scale">
              <Calendar className="w-4 h-4 mr-2" />
              {t('navbar.reserve')}
            </Button>
            <div className="flex items-center bg-neutral-900/40 px-2 py-1 rounded-md">
              <LanguageSwitcher />
            </div>
          </div>

          {/* Mobile: language flag + menu button */}
          <div className="md:hidden flex items-center gap-2">
            <div className="bg-neutral-900/40 px-2 py-1 rounded-md">
              <LanguageSwitcher />
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label={isMenuOpen ? t('navbar.ariaCloseMenu') : t('navbar.ariaOpenMenu')}
              className="hover:bg-white/10 focus-visible:ring-white"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden">
            <div
              className="px-2 pt-2 pb-3 space-y-1 backdrop-blur"
              style={{
                background: "var(--navbar-background-color, hsl(var(--navbar-background, var(--background)) / 0.9))",
                borderTopColor: "var(--navbar-border-color, hsl(var(--navbar-border, var(--border)) / 0.2))",
                '--foreground-color': "var(--navbar-foreground-color, hsl(var(--navbar-foreground, var(--foreground))))",
                '--border-color': "var(--navbar-border-color, hsl(var(--navbar-border, var(--border))))",
              }}
            >
              <Link to="/quartos" className="block px-3 py-2 transition-elegant" onClick={() => setIsMenuOpen(false)}>{t('navbar.rooms')}</Link>
              <Link to="/galeria" className="block px-3 py-2 transition-elegant" onClick={() => setIsMenuOpen(false)}>{t('navbar.gallery')}</Link>
              <Link to="/sobre" className="block px-3 py-2 transition-elegant" onClick={() => setIsMenuOpen(false)}>{t('navbar.about')}</Link>
              <Link to="/contato" className="block px-3 py-2 transition-elegant" onClick={() => setIsMenuOpen(false)}>{t('navbar.contact')}</Link>
              <div className="pt-4 space-y-2">
                {!isAuthenticated ? (
                  <>
                    <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                      <Button variant="ghost" size="sm" className="w-full justify-start hover:bg-white/10">
                        <User className="w-4 h-4 mr-2" />
                        {t('navbar.login')}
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
                      {t('navbar.viewAdmin')}
                    </Button>
                    <Button
                      size="sm"
                      className="w-full justify-start bg-primary hover:bg-primary-hover text-primary-foreground"
                      onClick={async () => {
                        await handleClientQuickLogin();
                        setIsMenuOpen(false);
                      }}
                    >
                      {t('navbar.viewClient')}
                    </Button>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link to="/conta" onClick={() => setIsMenuOpen(false)}>
                      <Button variant="ghost" size="sm" className="w-full justify-start">
                        <Settings className="w-4 h-4 mr-2" />
                        {t('navbar.account')}
                      </Button>
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" onClick={() => setIsMenuOpen(false)}>
                        <Button variant="ghost" size="sm" className="w-full justify-start">
                          {t('navbar.admin')}
                        </Button>
                      </Link>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start bg-white text-neutral-900 hover:bg-white/90"
                      onClick={async () => {
                        await supabase.auth.signOut();
                        setIsMenuOpen(false);
                      }}
                    >
                      {t('navbar.logout')}
                    </Button>
                  </div>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    scrollToSection('reservation');
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-yellow-400 hover-scale"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  {t('navbar.reserve')}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

    </nav>
  );
};
