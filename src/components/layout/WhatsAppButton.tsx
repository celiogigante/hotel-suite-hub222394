import { useEffect, useMemo, useState } from 'react';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
import { useI18n } from '@/i18n';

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
    const raw = (phone || '').replace(/\D+/g, '');
    const target = raw ? (raw.startsWith('55') ? raw : `55${raw}`) : '5566992367509';
    const msg = encodeURIComponent(t('whatsapp.defaultMessage'));
    return `https://wa.me/${target}?text=${msg}`;
  }, [phone, t]);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('whatsapp.aria')}
      className="fixed bottom-6 right-6 z-[60] inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-[#25D366]/30 hover:bg-[#1ebe57] transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#25D366]"
    >
      <svg
        className="w-8 h-8"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M20.52 3.48A11.86 11.86 0 0 0 12.05 0C5.49 0 .16 5.33.16 11.89c0 2.09.55 4.14 1.59 5.95L0 24l6.31-1.65A11.86 11.86 0 0 0 12 23.8C18.56 23.8 23.89 18.47 23.89 11.92c0-3.17-1.23-6.15-3.37-8.44zM12 21.84h-.01a9.9 9.9 0 0 1-4.99-1.36l-.36-.2-3.71.97.99-3.61-.23-.37a9.94 9.94 0 0 1-1.52-5.26C2.17 6.42 6.43 2.16 12.01 2.16c2.64 0 5.12 1.03 6.99 2.9a9.77 9.77 0 0 1 2.89 6.97c-.01 5.58-4.27 9.85-9.89 9.85zm5.09-7.46c-.31-.16-1.86-.92-2.15-1.02-.29-.1-.5-.16-.71.16-.2.32-.81 1.02-.99 1.2-.18.2-.37.23-.69.08-.31-.16-1.33-.49-2.53-1.56-.94-.83-1.57-1.86-1.75-2.18-.18-.31-.02-.49.14-.65.15-.15.33-.37.49-.56.16-.19.21-.32.32-.53.11-.21.06-.4-.03-.56-.08-.16-.71-1.71-.98-2.34-.26-.61-.52-.53-.72-.54l-.61-.01c-.21 0-.55.08-.84.4-.29.31-1.1 1.07-1.1 2.6 0 1.53 1.13 3.01 1.29 3.22.16.21 2.24 3.35 5.42 4.69.75.32 1.35.51 1.81.65.76.24 1.45.2 2 .12.61-.09 1.88-.75 2.14-1.5.26-.74.26-1.37.19-1.5-.08-.13-.29-.21-.62-.37z"/>
      </svg>
    </a>
  );
}
