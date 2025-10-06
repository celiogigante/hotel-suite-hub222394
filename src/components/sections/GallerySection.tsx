import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { defaultIntegrations } from '@/config/integrations';
import { loadGalleryIndex, getFiltersWithCounts, filterItemsBySelected, shouldShowInGallery, findMetaByUrl, type GalleryIndex } from '@/lib/galleryIndex';
import { LightboxCarousel } from '@/components/ui/lightbox';
import Reveal from '@/components/ui/Reveal';
import { safeFetch } from '@/lib/utils';

type Item = { name: string; url: string; thumbnail?: string | null; width?: number | null; height?: number | null };

export const GallerySection = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [gIndex, setGIndex] = useState<GalleryIndex | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useEffect(() => {
    const listFromImageKit = async (): Promise<Item[] | null> => {
      const isSandboxedIframe = (() => {
        try {
          const fe = (window as any).frameElement as HTMLElement | null;
          if (!fe) return false;
          const s = fe.getAttribute('sandbox');
          return s !== null && !s.includes('allow-same-origin');
        } catch {
          return false;
        }
      })();
      if (isSandboxedIframe) return null;

      let listEndpoint = (import.meta as any)?.env?.VITE_IMAGEKIT_LIST_ENDPOINT as string | undefined;
      if (!listEndpoint) {
        try {
          const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
          if (settings?.imagekitAuthEndpoint) {
            listEndpoint = settings.imagekitAuthEndpoint.replace('imagekit-auth', 'imagekit-list');
          }
        } catch {}
      }
      if (!listEndpoint) listEndpoint = defaultIntegrations.imagekit.listEndpoint || '/imagekit-list';
      try {
        const res = await safeFetch(`${listEndpoint}?folder=${encodeURIComponent('/gallery')}&limit=24`);
        if (!res || !res.ok) {
          // tentar fallback /functions/v1
          if (listEndpoint.includes('.functions.supabase.co/') && !listEndpoint.includes('/functions/v1/')) {
            const [left, right] = listEndpoint.split('.functions.supabase.co/');
            const alt = `${left}.functions.supabase.co/functions/v1/${right}`;
            try {
              const r2 = await safeFetch(`${alt}?folder=${encodeURIComponent('/gallery')}&limit=24`);
              if (r2 && r2.ok) {
                const j2 = await r2.json();
                return Array.isArray(j2?.items) ? j2.items : [];
              }
            } catch {
              return null;
            }
          }
          return null;
        }
        try {
          const json = await res.json();
          const arr: Item[] = Array.isArray(json?.items) ? json.items : [];
          return arr;
        } catch {
          return null;
        }
      } catch {
        return null;
      }
    };

    const listFromSupabase = async (): Promise<Item[]> => {
      const { data, error } = await supabase.storage
        .from('gallery')
        .list('', { limit: 50, sortBy: { column: 'name', order: 'desc' } });
      if (error) return [];
      return (data ?? [])
        .filter((f) => f.name && !f.name.endsWith('/'))
        .map((f) => {
          const { publicUrl } = supabase.storage.from('gallery').getPublicUrl(f.name).data;
          return { name: f.name, url: publicUrl } as Item;
        });
    };

    const load = async () => {
      setLoading(true);
      const idx = await loadGalleryIndex();
      setGIndex(idx);

      // Only attempt ImageKit listing if explicitly configured via VITE_IMAGEKIT_LIST_ENDPOINT
      // or admin_settings.imagekitAuthEndpoint — otherwise prefer Supabase to avoid CORS/network errors.
      let hasImageKitConfig = false;
      try {
        hasImageKitConfig = !!((import.meta as any)?.env?.VITE_IMAGEKIT_LIST_ENDPOINT);
        if (!hasImageKitConfig) {
          const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
          hasImageKitConfig = !!settings?.imagekitAuthEndpoint;
        }
      } catch {
        hasImageKitConfig = false;
      }

      if (hasImageKitConfig) {
        const ik = await listFromImageKit();
        if (ik && ik.length) {
          setItems(idx ? ik.filter((it) => shouldShowInGallery(idx, it.url)) : ik);
          setLoading(false);
          return;
        }
      }

      const sb = await listFromSupabase();
      setItems(idx ? sb.filter((it) => shouldShowInGallery(idx, it.url)) : sb);
      setLoading(false);
    };

    load().catch(() => {});
  }, []);

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-primary/10 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Nossa <span className="text-primary">Galeria</span>
          </h2>
          <p className="text-white max-w-2xl mx-auto">
            Explore momentos registrados no hotel. Veja mais fotos na página completa da galeria.
          </p>
        </div>

        {gIndex && getFiltersWithCounts(gIndex).length > 0 && (
          <div className="mb-6 flex flex-wrap gap-2 justify-center">
            <Button
              variant={selected.length === 0 ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelected([])}
            >
              Todos
            </Button>
            {getFiltersWithCounts(gIndex).map((f) => (
              <Button
                key={f.name}
                variant={selected.includes(f.name) ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelected((prev) => prev.includes(f.name) ? prev.filter((x) => x !== f.name) : [...prev, f.name])}
              >
                {f.name} ({f.count})
              </Button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="w-full h-40" />
            ))}
          </div>
        ) : (selected.length ? filterItemsBySelected(items, gIndex as any, selected) : items).length === 0 ? (
          <Card className="border-border/50">
            <CardContent className="p-6 text-center text-muted-foreground">
              Nenhuma imagem pública encontrada. Crie o bucket "gallery" no Supabase Storage e torne-o público.
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {(selected.length ? filterItemsBySelected(items, gIndex as any, selected) : items).slice(0, 12).map((it, idx) => {
                const meta = gIndex ? findMetaByUrl(gIndex, it.url) : null;
                const showDesc = !!(meta && meta.show_description && meta.description);
                return (
                  <Reveal key={it.name}>
                    <div className="group overflow-hidden rounded-md shadow-elegant">
                      <AspectRatio ratio={16 / 10}>
                        <button type="button" onClick={() => { setLightboxIndex(idx); setLightboxOpen(true); }} className="h-full w-full">
                          <img
                            src={it.thumbnail || it.url}
                            alt={it.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </button>
                      </AspectRatio>
                      {showDesc && (
                        <div className="p-2 text-xs text-muted-foreground">
                          {meta!.description}
                        </div>
                      )}
                    </div>
                  </Reveal>
                );
              })}
            </div>

            <LightboxCarousel
              images={(selected.length ? filterItemsBySelected(items, gIndex as any, selected) : items).slice(0, 12).map((i) => ({ url: i.url, alt: i.name }))}
              startIndex={lightboxIndex}
              open={lightboxOpen}
              onOpenChange={setLightboxOpen}
            />
          </>
        )}

        <div className="text-center mt-10">
          <Link to="/galeria">
            <Button variant="outline" size="lg" className="hover-scale">
              Ver mais fotos
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};
