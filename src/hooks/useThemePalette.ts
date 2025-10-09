import { useEffect, useState } from 'react';
import functionsApi, { ColorPalette } from '@/lib/functionsApi';
import { useHotel } from '@/hooks/useHotel';

export const applyPaletteTokens = (tokens: Record<string, string> | null | undefined) => {
  if (typeof document === 'undefined' || !tokens) return;
  const root = document.documentElement;
  Object.entries(tokens).forEach(([k, v]) => {
    const cssVar = `--${k}`;
    try { root.style.setProperty(cssVar, v); } catch {}
  });
};

export const useThemePalette = () => {
  const { hotelId } = useHotel();
  const [palettes, setPalettes] = useState<ColorPalette[]>([]);
  const [active, setActive] = useState<ColorPalette | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!hotelId) { setLoading(false); return; }
      setLoading(true);
      setError(null);
      try {
        // Ensure defaults exist
        await functionsApi.seedDefaultPalettes(hotelId).catch(() => null);
        const res = await functionsApi.getColorPalettes({ hotel_id: hotelId });
        const rows = (res && (res as any).data) || [];
        if (!mounted) return;
        setPalettes(rows);
        const def = rows.find((r: ColorPalette) => r.is_default) || rows[0] || null;
        setActive(def || null);
        if (def?.tokens) applyPaletteTokens(def.tokens);
      } catch (e: any) {
        if (!mounted) return;
        setError(e?.message || String(e));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [hotelId]);

  useEffect(() => {
    const handler = (ev: any) => {
      if (ev?.detail && typeof ev.detail === 'object') {
        try { applyPaletteTokens(ev.detail as Record<string, string>); } catch {}
      }
    };
    window.addEventListener('palette:apply', handler);
    return () => window.removeEventListener('palette:apply', handler);
  }, []);

  return { palettes, active, setActive, loading, error };
};

export default useThemePalette;
