import React from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { supabase } from '@/integrations/supabase/client';

const LANGS: { code: 'pt' | 'en' | 'es'; label: string; flag: string }[] = [
  { code: 'pt', label: 'Português', flag: '🇧🇷' },
  { code: 'en', label: 'English', flag: '🇺🇸' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
];

export default function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  async function changeLocale(l: 'pt' | 'en' | 'es') {
    if (l === locale) return;
    setLocale(l);
    try {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (user) {
        // persist preference in user metadata
        // @ts-ignore
        await supabase.auth.updateUser({ data: { locale: l } });
      }
    } catch (e) {
      // ignore
    }
  }

  return (
    <div className="flex items-center space-x-1">
      {LANGS.map((L) => {
        const selected = locale === L.code;
        return (
          <button
            key={L.code}
            onClick={() => changeLocale(L.code)}
            aria-pressed={selected}
            title={L.label}
            className={`inline-flex items-center gap-2 px-2 py-1 text-sm rounded-md focus:outline-none focus:ring-2 focus:ring-white transition-colors ${selected ? 'bg-white/10 text-white ring-1 ring-white' : 'text-white hover:bg-white/5'}`}
          >
            <span className="text-base leading-none">{L.flag}</span>
            <span className="ml-1 hidden md:inline">{L.code.toUpperCase()}</span>
            <span className="sr-only">{L.label}</span>
          </button>
        );
      })}
    </div>
  );
}
