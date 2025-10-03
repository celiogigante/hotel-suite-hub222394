import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isSandboxedIframe } from '@/lib/utils';
import functionsApi from '@/lib/functionsApi';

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

    const load = async () => {
      setLoading(true);
      setError(null);

      // Try via Edge Function first (works with apikey without auth), then fallback to direct Supabase
      let row: any = null;
      try {
        const res = await functionsApi.getHotels({ is_active: true });
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (rows && rows.length > 0) row = rows[0];
      } catch {}

      if (!row) {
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
          row = data || null;
        }
      }

      if (!active) return;
      if (row) {
        setHotel(row as Hotel);
        try { localStorage.setItem('current_hotel', JSON.stringify(row)); } catch {}
      } else {
        setHotel(null);
      }
      setLoading(false);
    };

    load();
    return () => { active = false; };
  }, []);

  return { hotel, hotelId: hotel?.id ?? null, loading, error };
};
