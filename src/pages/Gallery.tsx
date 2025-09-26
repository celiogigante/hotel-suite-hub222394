import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';

const Gallery = () => {
  const [items, setItems] = useState<{ name: string; url: string }[]>([]);

  const load = async () => {
    const { data, error } = await supabase.storage.from('gallery').list('', { limit: 100, sortBy: { column: 'name', order: 'desc' } });
    const supa = !error
      ? (data ?? [])
          .filter((f) => f.name && !f.name.endsWith('/'))
          .map((f) => ({ name: f.name, url: supabase.storage.from('gallery').getPublicUrl(f.name).data.publicUrl }))
      : [];
    let ik: { name: string; url: string }[] = [];
    try {
      const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
      if (Array.isArray(recent)) ik = recent;
    } catch {}
    setItems([...ik, ...supa]);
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
            {items.length === 0 ? (
              <p className="text-muted-foreground">Nenhuma imagem pública encontrada. Crie o bucket "gallery" no Supabase Storage e torne-o público.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {items.map((it) => (
                  <img key={it.name} src={it.url} alt={it.name} className="w-full h-40 object-cover rounded" />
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
