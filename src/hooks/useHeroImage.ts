import { useEffect, useMemo, useState } from 'react';
import functionsApi from '@/lib/functionsApi';
import { useHotel } from '@/hooks/useHotel';
import { safeStringify, isSandboxedIframe, safeFetch } from '@/lib/utils';
import { defaultIntegrations } from '@/config/integrations';
import { supabase } from '@/integrations/supabase/client';

// Removed invalid provider enum usage to avoid Supabase enum errors

const toWebp = (url: string | null | undefined) => {
  if (!url) return null;
  if (url.includes('imagekit.io') && !/([?&])tr=/.test(url)) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}tr=f-webp,q-90`;
  }
  return url;
};

const parseConfig = (raw: unknown): Record<string, any> => {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object' && raw !== null) {
    return raw as Record<string, any>;
  }
  return {};
};

const pickString = (candidates: unknown[]): string | null => {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (value !== null && value !== undefined) {
      const str = String(value).trim();
      if (str) return str;
    }
  }
  return null;
};

const extractHeroConfig = (config: Record<string, any>) => {
  const hero = pickString([
    config.heroImageUrl,
    config.hero_image_url,
    config.imageUrl,
    config.image_url,
  ]);
  const original = pickString([
    config.heroImageOriginalUrl,
    config.hero_image_original_url,
    config.originalUrl,
    config.original_url,
    config.original,
    config.source,
  ]);
  return {
    hero: hero ?? original ?? null,
    original: original ?? hero ?? null,
  };
};

const normalizeIntegrationRows = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (res.data) return [res.data];
  if (Array.isArray(res?.result)) return res.result;
  return [];
};

const readLocalHero = () => {
  if (typeof window === 'undefined') {
    return { hero: null as string | null, original: null as string | null };
  }
  try {
    const stored = localStorage.getItem('admin_settings');
    if (!stored) return { hero: null, original: null };
    const parsed = JSON.parse(stored);
    const hero = typeof parsed?.heroImageUrl === 'string' && parsed.heroImageUrl.trim()
      ? parsed.heroImageUrl.trim()
      : null;
    const original = typeof parsed?.heroImageOriginalUrl === 'string' && parsed.heroImageOriginalUrl.trim()
      ? parsed.heroImageOriginalUrl.trim()
      : null;
    return { hero, original };
  } catch {
    return { hero: null, original: null };
  }
};

const updateLocalHeroCache = (hero: string | null, original: string | null) => {
  if (typeof window === 'undefined') return;
  try {
    const stored = localStorage.getItem('admin_settings');
    const parsed = stored ? JSON.parse(stored) : {};
    const next = { ...parsed };
    if (hero) next.heroImageUrl = hero;
    if (original) next.heroImageOriginalUrl = original;
    localStorage.setItem('admin_settings', JSON.stringify(next));
  } catch {}
};

const hasHeroFields = (cfg: any) => {
  const c = parseConfig(cfg);
  return !!(
    c?.heroImageUrl || c?.hero_image_url || c?.imageUrl || c?.image_url ||
    c?.heroImageOriginalUrl || c?.hero_image_original_url || c?.originalUrl || c?.original_url || c?.original || c?.source
  );
};

const fetchHeroIntegration = async (hotelId: string) => {
  try {
    // Fetch all integration settings for the hotel and pick the first that contains hero fields
    const res = await functionsApi.getIntegrationSettings({ hotel_id: hotelId });
    const rows = normalizeIntegrationRows(res);
    const picked = rows.find((r: any) => hasHeroFields(r?.config));
    if (picked) return picked;
  } catch (err) {
    console.error('useHeroImage: getIntegrationSettings failed', err instanceof Error ? err : safeStringify(err));
  }

  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const { data, error } = await (supabase as any)
      .from('integration_settings')
      .select('*')
      .eq('hotel_id', hotelId);
    if (error) throw error;
    const arr = Array.isArray(data) ? data : (data ? [data] : []);
    const picked = arr.find((r: any) => hasHeroFields(r?.config));
    return picked || null;
  } catch (fallbackErr) {
    console.error('useHeroImage: supabase fallback failed', fallbackErr instanceof Error ? fallbackErr : safeStringify(fallbackErr));
    return null;
  }
};

export const useHeroImage = () => {
  const { hotelId } = useHotel();
  const initial = useMemo(() => readLocalHero(), []);
  const [heroUrl, setHeroUrl] = useState<string | null>(initial.hero);
  const [originalUrl, setOriginalUrl] = useState<string | null>(initial.original);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!hotelId) return;
    let active = true;

    const listFromImageKit = async (): Promise<string | null> => {
      try {
        if (isSandboxedIframe()) return null;
        let listEndpoint = (import.meta as any)?.env?.VITE_IMAGEKIT_LIST_ENDPOINT as string | undefined;
        if (!listEndpoint) {
          try {
            const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
            if (settings?.imagekitAuthEndpoint) {
              listEndpoint = settings.imagekitAuthEndpoint.replace('imagekit-auth', 'imagekit-list');
            }
            if (settings?.imagekitListEndpoint) {
              listEndpoint = settings.imagekitListEndpoint;
            }
          } catch {}
        }
        if (!listEndpoint) listEndpoint = defaultIntegrations.imagekit.listEndpoint || '/imagekit-list';

        // Only attempt cross-origin calls if explicitly allowed by a local flag to avoid noisy
        // "Failed to fetch" errors in preview/sandbox environments with strict CORS.
        let u: URL | null = null;
        try { u = new URL(listEndpoint, window.location.origin); } catch { u = null; }
        const isCrossOrigin = !!u && u.origin !== window.location.origin;
        const allowExternal = (() => {
          try { return localStorage.getItem('allowExternalIntegrations') === 'true'; } catch { return false; }
        })();
        if (isCrossOrigin && !allowExternal) {
          return null;
        }

        const url = `${u ? u.href : listEndpoint}?folder=${encodeURIComponent('/gallery')}&limit=1`;
        let res = await safeFetch(url, { cache: 'no-store' });
        if (!res || !res.ok) {
          if (listEndpoint.includes('.functions.supabase.co/') && !listEndpoint.includes('/functions/v1/')) {
            const [left, right] = listEndpoint.split('.functions.supabase.co/');
            const alt = `${left}.functions.supabase.co/functions/v1/${right}`;
            res = await safeFetch(`${alt}?folder=${encodeURIComponent('/gallery')}&limit=1`, { cache: 'no-store' });
          }
        }
        if (!res || !res.ok) return null;
        const json = await res.json().catch(() => null);
        const first = Array.isArray(json?.items) && json.items.length ? json.items[0] : null;
        return first?.url || null;
      } catch {
        return null;
      }
    };

    const listFromSupabase = async (): Promise<string | null> => {
      try {
        const { data, error } = await supabase.storage
          .from('gallery')
          .list('', { limit: 1, sortBy: { column: 'name', order: 'desc' } });
        if (error) return null;
        const file = (data || []).find((f: any) => f.name && !f.name.endsWith('/'));
        if (!file) return null;
        const { publicUrl } = supabase.storage.from('gallery').getPublicUrl(file.name).data;
        return publicUrl || null;
      } catch {
        return null;
      }
    };

    const loadHero = async () => {
      setLoading(true);
      try {
        const row = await fetchHeroIntegration(hotelId);
        let candidate: string | null = null;
        let original: string | null = null;
        if (row) {
          const config = parseConfig(row.config);
          const ext = extractHeroConfig(config);
          candidate = ext.hero;
          original = ext.original;
        }
        if (!candidate) {
          const fromIk = await listFromImageKit();
          if (fromIk) candidate = fromIk;
        }
        if (!candidate) {
          const fromSb = await listFromSupabase();
          if (fromSb) candidate = fromSb;
        }
        const optimized = toWebp(candidate);
        if (!active) return;
        if (optimized) setHeroUrl(optimized);
        if (original) setOriginalUrl(original);
        if (optimized || original) {
          updateLocalHeroCache(optimized ?? candidate ?? null, original ?? candidate ?? null);
        }
      } catch (err) {
        console.error('useHeroImage: failed to load hero image', err instanceof Error ? err : safeStringify(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadHero();
    return () => {
      active = false;
    };
  }, [hotelId]);

  return { heroUrl, originalUrl, loading };
};
