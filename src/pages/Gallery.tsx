import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { defaultIntegrations } from '@/config/integrations';
import { loadGalleryIndex, getFiltersWithCounts, filterItemsBySelected, shouldShowInGallery, sortItemsByOrder, findMetaByUrl, type GalleryIndex } from '@/lib/galleryIndex';

 type Item = { name: string; url: string; thumbnail?: string | null };

const Gallery = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [gIndex, setGIndex] = useState<GalleryIndex | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const listFromImageKit = async (): Promise<Item[] | null> => {
    // If running inside a sandboxed iframe (Builder preview), avoid network calls that will fail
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
      const res = await fetch(`${listEndpoint}?folder=${encodeURIComponent('/gallery')}&limit=60`);
      if (!res.ok) {
        if (listEndpoint.includes('.functions.supabase.co/') && !listEndpoint.includes('/functions/v1/')) {
          const [left, right] = listEndpoint.split('.functions.supabase.co/');
          const alt = `${left}.functions.supabase.co/functions/v1/${right}`;
          const r2 = await fetch(`${alt}?folder=${encodeURIComponent('/gallery')}&limit=60`);
          if (r2.ok) {
            const j2 = await r2.json();
            const arr2: Item[] = Array.isArray(j2?.items) ? j2.items : [];
            return arr2.map((i: any) => ({ name: i.name, url: i.url, thumbnail: i.thumbnail }));
          }
        }
        return null;
      }
      const json = await res.json();
      const arr: Item[] = Array.isArray(json?.items) ? json.items : [];
      return arr.map((i: any) => ({ name: i.name, url: i.url, thumbnail: i.thumbnail }));
    } catch {
      return null;
    }
  };

  const listFromSupabase = async (): Promise<Item[]> => {
    const { data, error } = await supabase.storage
      .from('gallery')
      .list('', { limit: 200, sortBy: { column: 'name', order: 'desc' } });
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
    setError('');
    try {
      const idx = await loadGalleryIndex();
      setGIndex(idx);

      const ik = await listFromImageKit();
      if (ik && ik.length) {
        const base = idx ? ik.filter((it) => shouldShowInGallery(idx, it.url)) : ik;
        setItems(idx ? sortItemsByOrder(base, idx) : base);
        setLoading(false);
        return;
      }

      const sb = await listFromSupabase();
      let merged = sb;
      try {
        const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
        if (Array.isArray(recent) && recent.length > 0) {
          merged = [...recent, ...sb].reduce((acc: Item[], it: any) => {
            if (!acc.find((a) => a.name === it.name && a.url === it.url)) acc.push(it);
            return acc;
          }, []);
        }
      } catch {}
      const base = idx ? merged.filter((it) => shouldShowInGallery(idx, it.url)) : merged;
      setItems(idx ? sortItemsByOrder(base, idx) : base);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visibleItems = gIndex ? (selected.length ? filterItemsBySelected(items, gIndex, selected) : items) : items;
  const filters = gIndex ? getFiltersWithCounts(gIndex) : [];

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Galeria</h1>
        <Card>
          <CardHeader>
            <CardTitle>Fotos</CardTitle>
          </CardHeader>
          <CardContent>
            {gIndex && filters.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                <Button
                  variant={selected.length === 0 ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelected([])}
                >
                  Todos
                </Button>
                {filters.map((f) => (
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
              <p className="text-muted-foreground">Carregando imagens...</p>
            ) : error ? (
              <div className="space-y-4">
                <p className="text-red-500">Erro: {error}</p>
                <Button onClick={load}>Tentar novamente</Button>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="space-y-4">
                <p className="text-muted-foreground">Nenhuma imagem encontrada.</p>
                <Button onClick={load}>Recarregar galeria</Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {visibleItems.map((it) => {
                  const meta = gIndex ? findMetaByUrl(gIndex, it.url) : null;
                  const showDesc = !!(meta && meta.show_description && meta.description);
                  return (
                    <div key={it.name} className="space-y-1">
                      <img src={it.thumbnail || it.url} alt={it.name} className="w-full h-40 object-cover rounded" />
                      {showDesc && (
                        <div className="text-xs text-muted-foreground">{meta!.description}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Gallery;
