import { useEffect, useMemo, useState } from 'react';
import { MapPin, Phone, Mail } from 'lucide-react';
import functionsApi from '@/lib/functionsApi';
import { useHotel } from '@/hooks/useHotel';

import { useI18n } from '@/i18n';

export default function LocationSection() {
  const { hotelId } = useHotel();
  const [settings, setSettings] = useState<any>(null);
  const { t } = useI18n();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!hotelId) return;
        const res = await functionsApi.getHotelSettings(hotelId);
        const data = res?.data ?? res ?? null;
        if (active) setSettings(data);
      } catch {
        if (active) setSettings(null);
      }
    })();
    return () => { active = false; };
  }, [hotelId]);

  const address = useMemo(() => {
    if (!settings) return '';
    const parts = [settings.address, settings.city, settings.state, settings.country].filter(Boolean);
    return parts.join(', ');
  }, [settings]);

  const mapSrc = useMemo(() => {
    const q = encodeURIComponent(address || 'Hotel');
    return `https://www.google.com/maps?q=${q}&output=embed`;
  }, [address]);

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-8 items-start">
        <div className="space-y-4">
          <h2 className="text-4xl md:text-5xl font-bold text-white">{t('sections.location.titlePrefix')} <span className="text-primary">{t('sections.location.titleHighlight')}</span></h2>
          <p className="text-white/90">{t('sections.location.subtitle')}</p>
          <div className="space-y-2 text-sm text-white/90">
            {address && (
              <div className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 text-primary" /><span>{address}</span></div>
            )}
            {settings?.contact_phone && (
              <a href={`tel:+${settings.contact_phone.replace(/\D+/g, '').startsWith('55') ? settings.contact_phone.replace(/\D+/g, '') : '55' + settings.contact_phone.replace(/\D+/g, '')}`} className="flex items-center gap-2 hover:underline">
                <Phone className="w-4 h-4 text-primary" />
                <span>{settings.contact_phone}</span>
              </a>
            )}
            {settings?.contact_email && (
              <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-primary" /><span>{settings.contact_email}</span></div>
            )}
          </div>
        </div>
        <div className="w-full h-[360px] md:h-[480px] rounded-lg overflow-hidden shadow-elegant border border-border/50 bg-background">
          <iframe title={t('sections.location.mapTitle')} src={mapSrc} className="w-full h-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </div>
      </div>
    </section>
  );
}
