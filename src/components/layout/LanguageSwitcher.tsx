import React from 'react';
import { useI18n } from '@/i18n';
import { supabase } from '@/integrations/supabase/client';

const LANGS: { code: 'pt' | 'en' | 'es'; label: string; img: string }[] = [
  { code: 'pt', label: 'Português', img: 'https://flagcdn.com/24x18/br.png' },
  { code: 'en', label: 'English', img: 'https://flagcdn.com/24x18/us.png' },
  { code: 'es', label: 'Español', img: 'https://flagcdn.com/24x18/es.png' },
];

export default function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  async function changeLocale(l: 'pt' | 'en' | 'es') {
    if (l === locale) return;
    // update in-memory and localStorage via provider
    setLocale(l);

    // persist preference in Supabase user metadata (best-effort)
    try {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (user) {
        // @ts-ignore
        await supabase.auth.updateUser({ data: { locale: l } });
      }
    } catch (e) {
      // ignore - fallback to localStorage in I18nProvider
    }

    // ensure a full reload with ?lang= to force I18nProvider to pick the new locale
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', l);
      window.history.replaceState({}, '', url.toString());
      // small delay to allow setLocale to propagate then reload
      setTimeout(() => window.location.reload(), 150);
    } catch (e) {
      // if window is not available, ignore
    }
  }

  return (
    <div className="flex items-center space-x-2">
      {LANGS.map((L) => {
        const selected = locale === L.code;
        return (
          <button
            key={L.code}
            onClick={() => changeLocale(L.code)}
            aria-pressed={selected}
            aria-label={L.label}
            title={L.label}
            className={`inline-flex items-center justify-center w-8 h-6 rounded-md overflow-hidden transition-shadow focus:outline-none focus:ring-2 focus:ring-white ${selected ? 'ring-2 ring-white/90 shadow-[0_0_0_2px_#ffffff40]' : 'hover:shadow-[0_0_0_4px_rgba(255,255,255,0.06)]'}`}
          >
            <img src={L.img} alt="" className="w-full h-full object-cover block" />
            <span className="sr-only">{L.label}</span>
          </button>
        );
      })}
    </div>
  );
}
