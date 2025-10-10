import { useEffect, useState } from 'react';
import functionsApi, { ColorPalette } from '@/lib/functionsApi';
import { useHotel } from '@/hooks/useHotel';

const storageKeyForHotel = (hotelId: string) => `palette_tokens::${hotelId}`;

export const PALETTE_TOKEN_KEYS = [
  'background', 'foreground',
  'card', 'card-foreground',
  'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'primary-hover', 'primary-light',
  'secondary', 'secondary-foreground', 'secondary-hover',
  'accent', 'accent-foreground',
  'muted', 'muted-foreground',
  'success', 'success-foreground',
  'warning', 'warning-foreground',
  'destructive', 'destructive-foreground',
  'border', 'input', 'ring',
  'navbar-background', 'navbar-border', 'navbar-foreground',
  'footer-background', 'footer-foreground',
  'gradient-overlay', 'image-overlay', 'modal-overlay',
] as const;

type PaletteTokens = Record<string, string> | null | undefined;

const setTokenValue = (root: HTMLElement, key: string, value: string) => {
  const trimmed = value.trim();
  const cssVar = `--${key}`;
  try { root.style.setProperty(cssVar, trimmed); } catch {}

  try {
    const isHslNumbers = /^\s*\d+\s+\d+%\s+\d+%\s*$/i.test(trimmed);
    let computed = trimmed;
    if (isHslNumbers) {
      // If token is provided as "H S% L%" (numeric), convert to hsl()
      computed = `hsl(${trimmed})`;
      try {
        // For navbar/footer backgrounds, prevent very light (near-white) values by lowering lightness
        const keyLower = key.toLowerCase();
        if (keyLower === 'navbar-background' || keyLower === 'footer-background') {
          const m = trimmed.match(/^\s*(\d+)\s+(\d+)%\s+(\d+)%/i);
          if (m) {
            const h = Number(m[1]);
            const s = Number(m[2]);
            let l = Number(m[3]);
            if (l >= 80) {
              // force to a darker background to keep contrast
              l = 12;
              computed = `hsl(${h} ${s}% ${l}%)`;
            }
          }
        }
      } catch {}
    } else if (/^(?:linear|radial|conic)-gradient\(/i.test(trimmed) || /^(?:rgba?|hsla?|hsl)\(/i.test(trimmed)) {
      computed = trimmed;
    } else if (/^#/.test(trimmed)) {
      computed = trimmed;
    }
    root.style.setProperty(`--${key}-color`, computed);
  } catch {}
};

const clearTokenValue = (root: HTMLElement, key: string) => {
  try { root.style.removeProperty(`--${key}`); } catch {}
  try { root.style.removeProperty(`--${key}-color`); } catch {}
};

export const applyPaletteTokens = (tokens: PaletteTokens) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (!tokens) {
    PALETTE_TOKEN_KEYS.forEach((key) => clearTokenValue(root, key));
    try { root.classList.remove('palette-applied'); } catch {}
    return;
  }

  const entries = Object.entries(tokens).filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '');
  const providedKeys = new Set(entries.map(([key]) => key));

  PALETTE_TOKEN_KEYS.forEach((key) => {
    if (!providedKeys.has(key)) {
      clearTokenValue(root, key);
    }
  });

  entries.forEach(([key, value]) => {
    setTokenValue(root, key, String(value));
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
      // Do not auto-apply persisted palette tokens on mount to avoid visual flicker
      // Tokens will still be available in localStorage and can be applied from the Admin manually.
      // const cached = readPersistedPaletteTokens(hotelId);
      // if (cached) applyPaletteTokens(cached);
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
          // Do not auto-apply the default palette to avoid flash-of-unstyled or color flicker.
          // Admin can apply palettes manually via the panel.
          // applyPaletteTokens(def.tokens);
          // persistPaletteTokens(hotelId, def.tokens);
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
