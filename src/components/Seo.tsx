import { useEffect } from 'react';
import { useI18n } from '@/i18n';

export type SeoProps = {
  title?: string;
  description?: string;
  ogImage?: string;
  canonical?: string;
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertAlternate(hreflang: string, href: string) {
  let el = document.querySelector(`link[rel="alternate"][hreflang="${hreflang}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'alternate');
    el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function withLangParam(url: URL, code: string) {
  const u = new URL(url.toString());
  u.searchParams.set('lang', code);
  return u.toString();
}

export function Seo({ title, description, ogImage, canonical }: SeoProps) {
  const { locale } = useI18n();

  useEffect(() => {
    if (title) document.title = title;
    if (description) upsertMeta('name', 'description', description);
    const img = ogImage || 'https://lovable.dev/opengraph-image-p98pqg.png';
    if (img) {
      upsertMeta('property', 'og:image', img);
      upsertMeta('name', 'twitter:image', img);
    }
    if (title) {
      upsertMeta('property', 'og:title', title);
    }
    if (description) {
      upsertMeta('property', 'og:description', description);
    }
    if (canonical) {
      upsertLink('canonical', canonical);
    }

    try {
      const base = canonical ? new URL(canonical) : new URL(window.location.href);
      upsertAlternate('pt', withLangParam(base, 'pt'));
      upsertAlternate('en', withLangParam(base, 'en'));
      upsertAlternate('es', withLangParam(base, 'es'));
      upsertAlternate('x-default', withLangParam(base, 'pt'));
      document.documentElement.setAttribute('lang', locale);
    } catch {}
  }, [title, description, ogImage, canonical, locale]);

  return null;
}

export default Seo;
