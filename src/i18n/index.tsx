import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Locale = 'pt' | 'en' | 'es';

// Import locale dictionaries (fallback/local copy)
import pt from './locales/pt.json';
import en from './locales/en.json';
import es from './locales/es.json';

import { supabase } from '@/integrations/supabase/client';

const DICTS: Record<Locale, Record<string, any>> = { pt, en, es };

function get(obj: any, path: string, fallback?: string): string {
  if (!path) return fallback || '';
  const parts = path.split('.');
  let cur: any = obj;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) {
      cur = cur[p];
    } else {
      return fallback ?? path;
    }
  }
  return typeof cur === 'string' ? cur : (fallback ?? path);
}

function interpolate(str: string, params?: Record<string, any>): string {
  if (!params) return str;
  return str.replace(/\{(.*?)\}/g, (_, key) => {
    const v = params[key.trim()];
    return v === undefined || v === null ? '' : String(v);
  });
}

export type I18nContextValue = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, params?: Record<string, any>) => string;
};

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

const STORAGE_KEY = 'app_locale';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const saved = (localStorage.getItem(STORAGE_KEY) || '').trim() as Locale;
      if (saved && (['pt','en','es'] as Locale[]).includes(saved)) return saved;
    } catch {}
    const nav = (navigator?.language || 'pt').toLowerCase();
    if (nav.startsWith('es')) return 'es';
    if (nav.startsWith('en')) return 'en';
    return 'pt';
  });

  const [remoteMap, setRemoteMap] = useState<Record<string, string>>({});

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch {}
  }, []);

  useEffect(() => {
    try { document.documentElement.lang = locale; } catch {}
  }, [locale]);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const result = await supabase
          .from('translations' as any)
          .select('key, value')
          .eq('locale', locale)
          .limit(10000) as any;
        
        const data = result?.data;
        const error = result?.error;
        
        if (!error && data && mounted) {
          const map: Record<string, string> = {};
          for (const row of data) {
            if (row && row.key) map[row.key] = row.value ?? '';
          }
          setRemoteMap(map);
        } else {
          setRemoteMap({});
        }
      } catch (e) {
        setRemoteMap({});
      }
    }
    load();
    return () => { mounted = false; };
  }, [locale]);

  const dict = useMemo(() => DICTS[locale] || DICTS.pt, [locale]);

  const t = useCallback((key: string, params?: Record<string, any>) => {
    // prioritize remote translations (flat keys)
    const remote = remoteMap[key];
    if (typeof remote === 'string' && remote.length > 0) return interpolate(remote, params);
    const s = get(dict, key, key);
    return interpolate(s, params);
  }, [dict, remoteMap]);

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
