import { useEffect, useMemo, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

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

  const href = useMemo(() => {
    const raw = (phone || '').replace(/\D+/g, '');
    const target = raw || '5599999999999';
    const msg = encodeURIComponent('Olá! Gostaria de mais informações.');
    return `https://wa.me/${target}?text=${msg}`;
  }, [phone]);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Fale conosco no WhatsApp"
      className="fixed bottom-6 right-6 z-[60] inline-flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-white shadow-lg shadow-green-500/30 hover:bg-green-600 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-green-400"
    >
      <MessageCircle className="w-7 h-7" />
    </a>
  );
}
