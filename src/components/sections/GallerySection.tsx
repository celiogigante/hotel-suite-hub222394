import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { defaultIntegrations } from '@/config/integrations';
import { loadGalleryIndex, getFiltersWithCounts, filterItemsBySelected, shouldShowInGallery, findMetaByUrl, type GalleryIndex } from '@/lib/galleryIndex';

type Item = { name: string; url: string; thumbnail?: string | null; width?: number | null; height?: number | null };

export const GallerySection = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [gIndex, setGIndex] = useState<GalleryIndex | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const listFromImageKit = async (): Promise<Item[] | null> => {
      // Prefer explicit config, but keep working defaults
      let base = (import.meta as any)?.env?.VITE_IMAGEKIT_LIST_ENDPOINT as string | undefined;
      if (!base) {
        try {
          const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
          if (settings?.imagekitAuthEndpoint) base = settings.imagekitAuthEndpoint.replace('imagekit-auth', 'imagekit-list');
        } catch {}
      }
      if (!base) base = defaultIntegrations.imagekit.listEndpoint || '/imagekit-list';

      // Build candidates toggling /functions/v1 presence
      const candidates: string[] = [];
      const hasV1 = base.includes('/functions/v1/');
      candidates.push(base);
      if (base.includes('.functions.supabase.co/')) {
        const [left, right] = base.split('.functions.supabase.co/');
        const toggled = hasV1
          ? `${left}.functions.supabase.co/${right.replace(/^functions\/v1\//, '')}`
          : `${left}.functions.supabase.co/functions/v1/${right}`;
        if (!candidates.includes(toggled)) candidates.push(toggled);
      }
      if (!candidates.includes('/functions/v1/imagekit-list')) candidates.push('/functions/v1/imagekit-list');
      if (!candidates.includes('/imagekit-list')) candidates.push('/imagekit-list');

      const qs = `?folder=${encodeURIComponent('/gallery')}&limit=24`;

      const fetchWithTimeout = async (u: string) => {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 6000);
        try {
          const res = await fetch(u + qs, { signal: ctrl.signal, mode: 'cors', cache: 'no-store' });
          clearTimeout(to);
          if (!res.ok) return null;
          const json = await res.json().catch(() => null);
          const arr: Item[] = Array.isArray(json?.items) ? json.items : [];
          return arr;
        } catch {
          clearTimeout(to);
          return null;
        }
      };

      for (const c of candidates) {
        const items = await fetchWithTimeout(c);
        if (items && items.length >= 0) return items; // empty array is valid
      }
      return null;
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
      const ik = await listFromImageKit();
      if (ik && ik.length) {
        setItems(idx ? ik.filter((it) => shouldShowInGallery(idx, it.url)) : ik);
        setLoading(false);
        return;
      }
      const sb = await listFromSupabase();
      setItems(idx ? sb.filter((it) => shouldShowInGallery(idx, it.url)) : sb);
      setLoading(false);
    };

    load();
  }, []);

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-background/70 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Nossa <span className="text-gradient">Galeria</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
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
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {(selected.length ? filterItemsBySelected(items, gIndex as any, selected) : items).slice(0, 12).map((it) => {
              const meta = gIndex ? findMetaByUrl(gIndex, it.url) : null;
              const showDesc = !!(meta && meta.show_description && meta.description);
              return (
                <div key={it.name} className="group overflow-hidden rounded-md shadow-elegant">
                  <AspectRatio ratio={16 / 10}>
                    <img
                      src={it.thumbnail || it.url}
                      alt={it.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </AspectRatio>
                  {showDesc && (
                    <div className="p-2 text-xs text-muted-foreground">
                      {meta!.description}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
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
