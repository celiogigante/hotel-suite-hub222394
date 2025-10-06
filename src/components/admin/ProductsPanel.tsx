import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import functionsApi from '@/lib/functionsApi';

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

        <div className="grid grid-cols-3 gap-4 mb-6">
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
        </div>

        <div className="flex gap-2 mb-4">
          <Button onClick={save}>Salvar</Button>
          <Button variant="outline" onClick={() => setForm({ hotel_id: hotelId, currency: 'BRL', category: 'general' })}>Limpar</Button>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Nome</th>
                <th>Preço</th>
                <th>Categoria</th>
                <th>Ativo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(p => (
                <tr key={p.id} className="border-t">
                  <td className="py-2">{p.name}</td>
                  <td>R$ {Number(p.price ?? 0).toFixed(2)}</td>
                  <td>{p.category}</td>
                  <td>{p.active ? 'Sim' : 'Não'}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => setForm(p)}>Editar</Button>
                    <Button variant="link" onClick={() => remove(p.id)}>Excluir</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
