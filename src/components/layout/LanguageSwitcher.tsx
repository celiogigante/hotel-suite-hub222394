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
        // store preference in user metadata so it persists across devices
        // supabase.auth.updateUser will use the current session
        // ignore errors silently (fallback to localStorage handled by I18nProvider)
        // @ts-ignore - supabase client typings
        await supabase.auth.updateUser({ data: { locale: l } });
      }
    } catch (e) {
      // noop
    }
  }

  return (
    <div className="flex items-center space-x-1">
      {LANGS.map((L) => (
        <Button
          key={L.code}
          variant={locale === L.code ? 'default' : 'ghost'}
          size="sm"
          className="px-2 py-1 text-sm"
          onClick={() => changeLocale(L.code)}
          aria-pressed={locale === L.code}
          title={L.label}
        >
          <span className="text-base">{L.flag}</span>
          <span className="sr-only">{L.label}</span>
        </Button>
      ))}
    </div>
  );
}
