import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { defaultIntegrations } from '@/config/integrations';
import { loadGalleryIndex, getFiltersWithCounts, filterItemsBySelected, shouldShowInGallery, type GalleryIndex } from '@/lib/galleryIndex';

 type Item = { name: string; url: string; thumbnail?: string | null };

const Gallery = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [gIndex, setGIndex] = useState<GalleryIndex | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const listFromImageKit = async (): Promise<Item[] | null> => {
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
      console.log('🖼️ Carregando galeria...');
      
      const ik = await listFromImageKit();
      console.log('📸 ImageKit response:', ik);
      
      if (ik && ik.length) {
        console.log(`✅ Encontradas ${ik.length} imagens no ImageKit`);
        setItems(ik);
        setLoading(false);
        return;
      }
      
      console.log('📂 Tentando Supabase Storage...');
      const sb = await listFromSupabase();
      console.log('🗄️ Supabase response:', sb);
      
      // Optionally merge local recent IK
      try {
        const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
        if (Array.isArray(recent) && recent.length > 0) {
          console.log(`🔄 Merging ${recent.length} imagens do localStorage`);
          const merged = [...recent, ...sb].reduce((acc: Item[], it: any) => {
            if (!acc.find((a) => a.name === it.name && a.url === it.url)) acc.push(it);
            return acc;
          }, []);
          setItems(merged);
          setLoading(false);
          return;
        }
      } catch {}
      
      console.log(`📊 Total final: ${sb.length} imagens`);
      setItems(sb);
    } catch (err: any) {
      console.error('❌ Erro ao carregar galeria:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Galeria</h1>
        <Card>
          <CardHeader>
            <CardTitle>Fotos</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Carregando imagens...</p>
            ) : error ? (
              <div className="space-y-4">
                <p className="text-red-500">Erro: {error}</p>
                <button 
                  onClick={load} 
                  className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90"
                >
                  Tentar novamente
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="space-y-4">
                <p className="text-muted-foreground">Nenhuma imagem encontrada na galeria.</p>
                <button 
                  onClick={load} 
                  className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90"
                >
                  Recarregar galeria
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {items.map((it) => (
                  <img key={it.name} src={it.thumbnail || it.url} alt={it.name} className="w-full h-40 object-cover rounded" />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Gallery;
