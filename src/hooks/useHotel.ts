import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isSandboxedIframe } from '@/lib/utils';

export type Hotel = {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export const useHotel = () => {
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const cached = localStorage.getItem('current_hotel');
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as Hotel;
        setHotel(parsed);
      } catch (_) {}
    }

    try {
      if (isSandboxedIframe()) {
        setLoading(false);
        return () => { active = false; };
      }
    } catch {}

    const load = async () => {
      setLoading(true);
      setError(null);
      const { data, error } = await (supabase as any)
        .from('hotels')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setError(error.message);
      } else {
        if (data) {
          setHotel(data as Hotel);
          localStorage.setItem('current_hotel', JSON.stringify(data));
        } else {
          setHotel(null);
        }
      }
      setLoading(false);
    };

    load();
    return () => { active = false; };
  }, []);

  return { hotel, hotelId: hotel?.id ?? null, loading, error };
};
