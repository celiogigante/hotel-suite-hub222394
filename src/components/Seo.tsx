import { useEffect } from 'react';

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

export function Seo({ title, description, ogImage, canonical }: SeoProps) {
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
  }, [title, description, ogImage, canonical]);

  return null;
}

export default Seo;
