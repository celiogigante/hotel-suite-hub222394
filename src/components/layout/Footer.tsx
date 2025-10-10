import React, { useEffect, useState } from 'react';
import { MapPin, Phone, Mail, Instagram, Facebook, Twitter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
import { useI18n } from '@/i18n';
const defaultLogo = "https://ik.imagekit.io/57fvst8pg/gallery/Gemini_Generated_Image_zfto7ezfto7ezfto.png?updatedAt=1759795352847";

export const Footer = () => {
  const { hotelId } = useHotel();
  const [logoUrl, setLogoUrl] = useState<string>(defaultLogo);
  const { t } = useI18n();
  const [logoScalePercent, setLogoScalePercent] = useState<number>(100);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!hotelId) { if (active) { setLogoUrl(defaultLogo); setLogoScalePercent(100); } return; }
      try {
        const res = await functionsApi.getHotelSettings(hotelId);
        const u = (res as any)?.data?.logo_url;
        if (active) setLogoUrl(typeof u === 'string' && u.trim() ? u.trim() : defaultLogo);
      } catch {
        if (active) setLogoUrl(defaultLogo);
      }
      try {
        const integ = await functionsApi.getIntegrationSettings({ hotel_id: hotelId, provider: 'imagekit' as any });
        const row = Array.isArray((integ as any)?.data) ? (integ as any).data[0] : (Array.isArray(integ) ? integ[0] : (integ as any)?.data);
        const cfg = row && row.config ? (typeof row.config === 'string' ? JSON.parse(row.config) : row.config) : {};
        const pct = Number(cfg?.logoScalePercent) || 100;
        if (active) setLogoScalePercent(pct);
      } catch {}
    };
    load();
    return () => { active = false; };
  }, [hotelId]);

  useEffect(() => { const onLogo = (e: any) => { const u = e?.detail; if (typeof u === 'string' && u.trim()) setLogoUrl(u.trim()); }; const onScale = (e:any) => { const v = Number(e?.detail); if (!Number.isNaN(v)) setLogoScalePercent(v); }; window.addEventListener('hotelLogoUpdated', onLogo as EventListener); window.addEventListener('hotelLogoScaleUpdated', onScale as EventListener); return () => { window.removeEventListener('hotelLogoUpdated', onLogo as EventListener); window.removeEventListener('hotelLogoScaleUpdated', onScale as EventListener); }; }, []);
  const footerStyle = {
    background: "var(--footer-background-color, hsl(var(--footer-background, var(--background)) / 0.95))",
    color: "var(--footer-foreground-color, hsl(var(--footer-foreground, var(--foreground))))",
    '--foreground-color': "var(--footer-foreground-color, hsl(var(--footer-foreground, var(--foreground))))",
    '--border-color': "var(--footer-foreground-color, hsl(var(--footer-foreground, var(--border))))",
  } as React.CSSProperties;
  return (
    <footer style={footerStyle}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div>
            <div className="flex items-center space-x-2 mb-6">
              {(() => { const h = Math.max(8, Math.round(32 * (logoScalePercent / 100))); return (<img src={logoUrl} alt={t('footer.brandAlt')} className="w-auto" style={{ height: `${h}px`, maxHeight: `${h}px` }} />); })()}
              <span className="sr-only">{t('footer.brandAlt')}</span>
            </div>
            <p className="text-white/80 mb-6">
              {t('footer.brandDescription')}
            </p>
            <div className="flex space-x-4">
              <Button variant="ghost" size="sm" className="text-white/80 hover:text-primary">
                <Facebook className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm" className="text-white/80 hover:text-primary">
                <Instagram className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm" className="text-white/80 hover:text-primary">
                <Twitter className="w-5 h-5" />
              </Button>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-semibold mb-6">{t('footer.quickLinksTitle')}</h3>
            <ul className="space-y-3">
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('navbar.home')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('navbar.rooms')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('footer.services')}
                </a>
              </li>
              <li>
                <a href="/galeria" className="text-white/80 hover:text-primary transition-elegant">
                  {t('navbar.gallery')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('navbar.contact')}
                </a>
              </li>
            </ul>
          </div>

          {/* Services */}
          <div>
            <h3 className="text-lg font-semibold mb-6">{t('footer.servicesTitle')}</h3>
            <ul className="space-y-3">
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('footer.serviceSpa')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('footer.serviceRestaurant')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('footer.servicePool')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('footer.serviceGym')}
                </a>
              </li>
              <li>
                <a href="#" className="text-white/80 hover:text-primary transition-elegant">
                  {t('footer.serviceEvents')}
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-lg font-semibold mb-6">{t('footer.contactTitle')}</h3>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <MapPin className="w-5 h-5 text-primary mt-1" />
                <div>
                  <p className="text-white/80">
                    {t('footer.addressLine1')}<br />
                    {t('footer.addressLine2')}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Phone className="w-5 h-5 text-primary" />
                <p className="text-white/80">
                  {t('footer.phone')}
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <Mail className="w-5 h-5 text-primary" />
                <p className="text-white/80">
                  {t('footer.email')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
  <div className="border-t" style={{ borderTopColor: "hsl(var(--footer-foreground, var(--foreground)) / 0.2)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row justify-between items-center">
            {/* I18n debug (visible during development) */}
            <div className="text-xs text-white/60 mr-4">{typeof (window as any).__I18N_DEBUG !== 'undefined' ? `locale=${(window as any).__I18N_DEBUG.locale} translations=${(window as any).__I18N_DEBUG.count}` : null}</div>
            <p className="text-white/60 text-sm">
              {t('footer.copyright')}
            </p>
            <div className="flex space-x-6 mt-4 md:mt-0">
              <a href="#" className="text-white/60 hover:text-primary text-sm transition-elegant">
                {t('footer.privacy')}
              </a>
              <a href="#" className="text-white/60 hover:text-primary text-sm transition-elegant">
                {t('footer.terms')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
