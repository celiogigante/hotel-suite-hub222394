import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';

type Product = {
  id: string;
  hotel_id: string;
  name: string;
  price: number;
  currency?: string;
  category?: string;
  active?: boolean;
};

export default function ProductsPanel({ hotelId }: { hotelId: string }) {
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Partial<Product>>({ hotel_id: hotelId, currency: 'BRL', category: 'general' });

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).from('products').select('*').eq('hotel_id', hotelId).order('created_at');
    if (!error && data) setItems(data);
    setLoading(false);
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId]);

  const save = async () => {
    if (!form.name) return alert('Nome é obrigatório');
    setLoading(true);
    if (form.id) {
      const { error } = await (supabase as any).from('products').update(form).eq('id', form.id);
      if (error) alert(error.message);
    } else {
      const { error } = await (supabase as any).from('products').insert(form);
      if (error) alert(error.message);
    }
    setForm({ hotel_id: hotelId, currency: 'BRL', category: 'general' });
    await load(); setLoading(false);
  };

  const remove = async (id?: string) => {
    if (!id) return; if (!confirm('Excluir produto?')) return;
    setLoading(true);
    const { error } = await (supabase as any).from('products').delete().eq('id', id);
    if (error) alert(error.message);
    await load(); setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Produtos (Restaurante / Serviços)</CardTitle>
        <p className="text-sm text-muted-foreground">Itens consumíveis que podem ser cobrados na conta do quarto.</p>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button onClick={() => setForm({ hotel_id: hotelId, currency: 'BRL', category: 'general' })}>+ Novo Produto</Button>
          <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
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
