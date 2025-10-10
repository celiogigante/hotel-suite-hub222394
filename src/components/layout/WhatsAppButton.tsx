import { useEffect, useMemo, useState } from 'react';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
import { useI18n } from '@/i18n';
import { Phone } from 'lucide-react';

export default function WhatsAppButton() {
  const { hotelId } = useHotel();
  const [phone, setPhone] = useState<string>('');

  useEffect(() => {
    let active = true;

    const localOverride = (() => {
      try {
        const s = localStorage.getItem('admin_settings');
        if (!s) return '';
        const parsed = JSON.parse(s);
        return typeof parsed?.whatsapp_phone === 'string' ? parsed.whatsapp_phone : '';
      } catch {
        return '';
      }
    })();
    if (localOverride) setPhone(localOverride);

    const load = async () => {
      if (!hotelId) return;
      try {
        const res = await functionsApi.getHotelSettings(hotelId);
        const row = (res && (res as any).data) ? (res as any).data : null;
        if (active && row && typeof row.contact_phone === 'string' && row.contact_phone.trim()) {
          setPhone(row.contact_phone.trim());
        }
      } catch {}
    };

    load();
    return () => { active = false; };
  }, [hotelId]);

  const { t } = useI18n();
  const href = useMemo(() => {
    const raw = (phone || '').replace(/\D+/g, '') || '5566992367509';
    const withCountry = raw.startsWith('55') ? raw : `55${raw}`;
    return `tel:+${withCountry}`;
  }, [phone]);

  return (
    <a
      href={href}
      aria-label={t('contact.phone')}
      className="fixed bottom-6 right-6 z-[60] inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 hover:bg-primary/90 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary"
    >
      <Phone className="w-8 h-8" />
    </a>
  );
}
