import { useEffect, useState } from 'react';
import functionsApi, { ColorPalette } from '@/lib/functionsApi';
import { useHotel } from '@/hooks/useHotel';

const storageKeyForHotel = (hotelId: string) => `palette_tokens::${hotelId}`;

export const applyPaletteTokens = (tokens: Record<string, string> | null | undefined) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!tokens) {
    try { root.classList.remove('palette-applied'); } catch {}
    return;
  }
  Object.entries(tokens).forEach(([k, v]) => {
    const cssVar = `--${k}`;
    try { root.style.setProperty(cssVar, v); } catch {}

    // Also set a computed color variant (--<k>-color) which contains a usable CSS color string
    try {
      const isHslNumbers = /^\s*\d+\s+\d+%\s+\d+%\s*$/i.test(String(v));
      let computed = String(v);
      if (isHslNumbers) {
        computed = `hsl(${v})`;
      } else if (/^linear-gradient\(|^radial-gradient\(|^rgba\(|^hsla\(|^hsl\(/i.test(String(v))) {
        computed = String(v);
      } else if (/^#/.test(String(v))) {
        // hex -> use as-is
        computed = String(v);
      }
      root.style.setProperty(`--${k}-color`, computed);
    } catch {}
  });
  try { root.classList.add('palette-applied'); } catch {}
};

export const readPersistedPaletteTokens = (hotelId: string): Record<string, string> | null => {
  if (!hotelId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKeyForHotel(hotelId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
  } catch {}
  return null;
};

export const persistPaletteTokens = (hotelId: string, tokens: Record<string, string> | null | undefined) => {
  if (!hotelId || typeof window === 'undefined' || !tokens) return;
  try {
    window.localStorage.setItem(storageKeyForHotel(hotelId), JSON.stringify(tokens));
  } catch {}
};

export const useThemePalette = () => {
  const { hotelId } = useHotel();
  const [palettes, setPalettes] = useState<ColorPalette[]>([]);
  const [active, setActive] = useState<ColorPalette | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    if (hotelId) {
      const cached = readPersistedPaletteTokens(hotelId);
      if (cached) applyPaletteTokens(cached);
    }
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
        if (def?.tokens) {
          applyPaletteTokens(def.tokens);
          persistPaletteTokens(hotelId, def.tokens);
        }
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
        try {
          applyPaletteTokens(ev.detail as Record<string, string>);
          if (hotelId) persistPaletteTokens(hotelId, ev.detail as Record<string, string>);
        } catch {}
      }
    };
    window.addEventListener('palette:apply', handler);
    return () => window.removeEventListener('palette:apply', handler);
  }, [hotelId]);

  return { palettes, active, setActive, loading, error };
};

export default useThemePalette;
