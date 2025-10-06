import React, { useEffect, useState } from 'react';
import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import functionsApi from '@/lib/functionsApi';
import { useHeroImage } from '@/hooks/useHeroImage';
import { loadGalleryIndex, getFiltersWithCounts, findMetaByUrl } from '@/lib/galleryIndex';

type Product = {
  id: string;
  hotel_id: string;
  name: string;
  price: number;
  currency?: string;
  category?: string;
  active?: boolean;
  image_url?: string | null;
};

export default function ProductsPanel({ hotelId }: { hotelId: string }) {
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Partial<Product>>({ hotel_id: hotelId, currency: 'BRL', category: 'general' });
  const [categoryFilter, setCategoryFilter] = useState<string>('__all');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const { heroUrl } = useHeroImage();
  const [systemImages, setSystemImages] = useState<string[]>([]);
  const [imageSource, setImageSource] = useState<'system' | 'custom'>('system');

  const [galleryIdx, setGalleryIdx] = useState<any | null>(null);
  const [galleryFilters, setGalleryFilters] = useState<string[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('__all');
  const [includeHidden, setIncludeHidden] = useState<boolean>(true);

  useEffect(() => { // load gallery index images and filters
    let active = true;
    (async () => {
      try {
        const idx = await loadGalleryIndex();
        const urls = Object.values(idx.items || {}).map(i => i.url).filter(Boolean) as string[];
        const combined = [ ...(heroUrl ? [heroUrl] : []), ...urls ];
        const normalizeKey = (u: string) => {
          try { const o = new URL(u); return (o.origin + o.pathname).replace(/\/+$/,''); } catch { return u.split('?')[0].replace(/\/+$/,''); }
        };
        const uniqMap = new Map<string, string>();
        combined.forEach(u => { const k = normalizeKey(u); if (!uniqMap.has(k) && u) uniqMap.set(k, u); });
        const list = Array.from(uniqMap.values());
        if (active) {
          setGalleryIdx(idx);
          setSystemImages(list);
          // derive filters
          try {
            const f = getFiltersWithCounts(idx).map(ff => ff.name);
            setGalleryFilters(f);
          } catch (e) {
            setGalleryFilters([]);
          }
        }
      } catch (e) {
        if (active) {
          setSystemImages(heroUrl ? [heroUrl] : []);
          setGalleryFilters([]);
        }
      }
    })();
    return () => { active = false; };
  }, [heroUrl]);

  const load = async () => {
    setLoading(true);
    try {
      const r = await functionsApi.getProducts({ hotel_id: hotelId, category: categoryFilter !== '__all' ? categoryFilter : undefined });
      if (r?.data) setItems(r.data as Product[]);
      try {
        const rc = await functionsApi.getProductCategories({ hotel_id: hotelId });
        if (rc?.data && Array.isArray(rc.data)) setCategories(rc.data.map((c:any) => ({ id: c.id, name: c.name })));
      } catch (e) {
        // optional table; ignore errors
      }
    } catch (e:any) {
      // ignore
    }
    setLoading(false);
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId, categoryFilter]);

  const save = async () => {
    if (!form.name) return alert('Nome é obrigatório');
    setLoading(true);
    try {
      if (form.id) {
        await functionsApi.updateProduct(form);
      } else {
        await functionsApi.createProduct(form);
      }
      setForm({ hotel_id: hotelId, currency: 'BRL', category: 'general' });
      await load();
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  const remove = async (id?: string) => {
    if (!id) return; if (!confirm('Excluir produto?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteProduct(id);
      await load();
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Produtos (Restaurante / Serviços)</CardTitle>
        <p className="text-sm text-muted-foreground">Itens consumíveis que podem ser cobrados na conta do quarto.</p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2 mb-4 items-end">
          <div className="min-w-[220px]">
            <Label>Filtrar por categoria</Label>
            <select className="border rounded px-2 py-1 w-full" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="__all">Todas</option>
              {Array.from(new Set([...categories.map(c => c.name), ...items.map(i => i.category || '').filter(Boolean)])).map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <Button onClick={() => setForm({ hotel_id: hotelId, currency: 'BRL', category: 'general' })}>+ Novo Produto</Button>
          <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-2">
          <div>
            <Label>Categoria (opcional - tabela de categorias)</Label>
            <div className="flex gap-2">
              <select className="border rounded px-2 py-1 w-full" value={form.category || ''} onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))}>
                <option value="">-</option>
                {categories.map(c => (<option key={c.id} value={c.name}>{c.name}</option>))}
              </select>
              <Input placeholder="Nova categoria" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
              <Button type="button" onClick={async () => {
                if (!newCategory.trim()) return;
                try { await functionsApi.createProductCategory({ hotel_id: hotelId, name: newCategory.trim() }); setNewCategory(''); await load(); } catch {}
              }}>Criar</Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          <div>
            <Label>Nome</Label>
            <Input value={form.name || ''} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <Label>Preço</Label>
            <Input value={String(form.price ?? '')} onChange={(e) => setForm(f => ({ ...f, price: parseFloat(e.target.value || '0') }))} />
          </div>
          <div>
            <Label>Categoria</Label>
            <Input value={form.category || ''} onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))} />
          </div>
          <div>
            <Label>Imagem</Label>
            <div className="flex items-center gap-3">
              <div className="w-28 h-20 border rounded overflow-hidden bg-muted flex items-center justify-center">
                {form.image_url ? (
                  <img src={form.image_url} alt="preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-xs text-muted-foreground px-2 text-center">Sem imagem selecionada</div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button onClick={() => setImageModalOpen(true)}>Selecionar imagem</Button>
                  <Button variant="outline" onClick={() => setForm(f => ({ ...f, image_url: undefined }))}>Remover</Button>
                </div>

                <div className="flex items-center gap-2">
                  <select className="border rounded px-2 py-1" value={imageSource} onChange={(e) => setImageSource(e.target.value as any)}>
                    <option value="system">Sistema</option>
                    <option value="custom">URL personalizada</option>
                  </select>
                  {imageSource === 'custom' && (
                    <Input value={form.image_url || ''} onChange={(e) => setForm(f => ({ ...f, image_url: e.target.value }))} placeholder="https://.../image.jpg" />
                  )}
                </div>
              </div>
            </div>

            <Dialog open={imageModalOpen} onOpenChange={(open) => setImageModalOpen(open)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Selecionar imagem do sistema</DialogTitle>
                </DialogHeader>

                <div className="mb-3 flex items-center gap-3">
                  <div>
                    <Label>Filtrar imagens</Label>
                    <select className="border rounded px-2 py-1" value={selectedFilter} onChange={(e) => setSelectedFilter(e.target.value)}>
                      <option value="__all">Todas</option>
                      <option value="__hidden">Ocultas (não na galeria)</option>
                      {galleryFilters.map(f => (<option key={f} value={f}>{f}</option>))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={includeHidden} onChange={(e) => setIncludeHidden(e.target.checked)} />
                      Incluir imagens ocultas
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 max-h-[60vh] overflow-auto">
                  {systemImages
                    .filter(u => {
                      const meta = galleryIdx ? findMetaByUrl(galleryIdx, u) : null;
                      if (selectedFilter === '__all') {
                        if (!meta) return !!includeHidden || true;
                        return includeHidden ? true : (meta.in_gallery !== false);
                      }
                      if (selectedFilter === '__hidden') return !!(meta && meta.in_gallery === false);
                      return !!(meta && Array.isArray(meta.filters) && meta.filters.includes(selectedFilter));
                    })
                    .map((u) => {
                      const filename = u.split('/').slice(-1)[0];
                      const selected = modalSelectedImage === u;
                      return (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setModalSelectedImage(u)}
                          className={`border rounded overflow-hidden bg-white p-0 ${selected ? 'ring-2 ring-primary' : ''}`}
                          title={filename}
                        >
                          <img src={u} alt={filename} className="w-full h-24 object-cover" />
                        </button>
                      );
                    })}
                </div>

                <DialogFooter>
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="outline" onClick={() => { setModalSelectedImage(null); setImageModalOpen(false); }}>Cancelar</Button>
                    <Button onClick={() => { setForm(f => ({ ...f, image_url: modalSelectedImage || undefined })); setImageModalOpen(false); }}>Selecionar</Button>
                  </div>
                </DialogFooter>
              </DialogContent>
            </Dialog>

          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <Button onClick={save}>Salvar</Button>
          <Button variant="outline" onClick={() => setForm({ hotel_id: hotelId, currency: 'BRL', category: 'general' })}>Limpar</Button>
        </div>

        <div className="mb-3 flex items-center gap-3">
          <div>
            <Label>Filtrar imagens</Label>
            <select className="border rounded px-2 py-1" value={selectedFilter} onChange={(e) => setSelectedFilter(e.target.value)}>
              <option value="__all">Todas</option>
              <option value="__hidden">Ocultas (não na galeria)</option>
              {galleryFilters.map(f => (<option key={f} value={f}>{f}</option>))}
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={includeHidden} onChange={(e) => setIncludeHidden(e.target.checked)} />
              Incluir imagens ocultas
            </label>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-6">
          {systemImages
            .filter(u => {
              const meta = galleryIdx ? findMetaByUrl(galleryIdx, u) : null;
              if (selectedFilter === '__all') {
                if (!meta) return !!includeHidden || true; // include hero/unguarded images
                return includeHidden ? true : (meta.in_gallery !== false);
              }
              if (selectedFilter === '__hidden') {
                return !!(meta && meta.in_gallery === false);
              }
              // specific filter
              return !!(meta && Array.isArray(meta.filters) && meta.filters.includes(selectedFilter));
            })
            .map((u) => {
              const filename = u.split('/').slice(-1)[0];
              const selected = (form.image_url || '') === u;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, image_url: u }))}
                  className={`border rounded overflow-hidden bg-white p-0 ${selected ? 'ring-2 ring-primary' : ''}`}
                  title={filename}
                >
                  <img src={u} alt={filename} className="w-full h-20 object-cover" />
                </button>
              );
            })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map(p => (
            <div key={p.id} className="border rounded overflow-hidden bg-card flex flex-col">
              {p.image_url ? (
                <img src={p.image_url} alt={p.name} className="w-full h-40 object-cover" />
              ) : (
                <div className="w-full h-40 bg-muted flex items-center justify-center text-sm text-muted-foreground">Sem imagem</div>
              )}
              <div className="p-3 flex-1 flex flex-col">
                <div className="font-semibold">{p.name}</div>
                <div className="text-sm text-muted-foreground">{p.category}</div>
                <div className="mt-auto flex items-center justify-between">
                  <div className="text-sm">R$ {Number(p.price ?? 0).toFixed(2)}</div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={() => setForm(p)}>Editar</Button>
                    <Button variant="link" onClick={() => remove(p.id)}>Excluir</Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="text-sm text-muted-foreground">Nenhum item disponível no momento.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
