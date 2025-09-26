import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Skeleton } from '@/components/ui/skeleton';

type Item = { name: string; url: string };

export const GallerySection = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      // Try to read recent ImageKit uploads stored by Admin
      let ik: Item[] = [];
      try {
        const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
        if (Array.isArray(recent)) {
          ik = recent.map((r: any) => ({ name: r.name, url: r.url }));
        }
      } catch {}

      // Also fetch from Supabase bucket as fallback/extra
      const { data, error } = await supabase.storage
        .from('gallery')
        .list('', { limit: 24, sortBy: { column: 'name', order: 'desc' } });

      const supa = !error
        ? (data ?? [])
            .filter((f) => f.name && !f.name.endsWith('/'))
            .map((f) => ({
              name: f.name,
              url: supabase.storage.from('gallery').getPublicUrl(f.name).data.publicUrl,
            }))
        : [];

      setItems([...ik, ...supa]);
      setLoading(false);
    };

    load();
  }, []);

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Nossa <span className="text-gradient">Galeria</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Explore momentos registrados no hotel. Veja mais fotos na página completa da galeria.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="w-full h-40" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card className="border-border/50">
            <CardContent className="p-6 text-center text-muted-foreground">
              Nenhuma imagem pública encontrada. Crie o bucket "gallery" no Supabase Storage e torne-o público.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {items.slice(0, 12).map((it) => (
              <div key={it.name} className="group overflow-hidden rounded-md shadow-elegant">
                <AspectRatio ratio={16 / 10}>
                  <img
                    src={it.url}
                    alt={it.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </AspectRatio>
              </div>
            ))}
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
