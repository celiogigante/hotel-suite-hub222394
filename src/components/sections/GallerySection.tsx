import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { loadGalleryIndex, getFiltersWithCounts, filterItemsBySelected, shouldShowInGallery, findMetaByUrl, type GalleryIndex } from '@/lib/galleryIndex';
import { LightboxCarousel } from '@/components/ui/lightbox';
import Reveal from '@/components/ui/Reveal';
import { useI18n } from '@/i18n';
import { useEffect, useState } from 'react';

type Item = { name: string; url: string; thumbnail?: string | null; width?: number | null; height?: number | null };

export const GallerySection = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [gIndex, setGIndex] = useState<GalleryIndex | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const { t } = useI18n();

  useEffect(() => {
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

      // Usa Supabase como fonte principal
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
            {t('sections.gallery.titlePrefix')} <span className="text-primary">{t('sections.gallery.titleHighlight')}</span>
          </h2>
          <p className="text-white max-w-2xl mx-auto">
            {t('sections.gallery.subtitle')}
          </p>
        </div>

        {gIndex && getFiltersWithCounts(gIndex).length > 0 && (
          <div className="mb-6 flex flex-wrap gap-2 justify-center">
            <Button
              variant={selected.length === 0 ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelected([])}
            >
              {t('sections.gallery.all')}
            </Button>
            {getFiltersWithCounts(gIndex).map((f) => (
              <Button
                key={f.name}
                variant={selected.includes(f.name) ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelected((prev) => prev.includes(f.name) ? prev.filter((x) => x !== f.name) : [...prev, f.name])}
              >
                {(() => { const k = `gallery.filters.${f.name}`; const v = t(k); return `${v === k ? f.name : v} (${f.count})`; })()}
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
              {t('sections.gallery.emptyMessage')}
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
            <Button variant="default" size="lg" className="hover-scale">
              {t('sections.gallery.viewMore')}
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};
