import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import functionsApi from '@/lib/functionsApi';

type RoomType = {
  id: string;
  hotel_id: string;
  name: string;
  description?: string;
  capacity?: number;
  beds?: number;
  price?: string | number;
  active?: boolean;
};

export default function RoomTypesPanel({ hotelId }: { hotelId: string }) {
  const [items, setItems] = useState<RoomType[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<RoomType | null>(null);
  const [form, setForm] = useState<Partial<RoomType>>({});

  const load = async () => {
    setLoading(true);
    try {
      const res = await functionsApi.getRoomTypes(hotelId);
      if (res?.data) setItems(res.data as RoomType[]);
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId]);

  const startCreate = () => { setEditing(null); setForm({ hotel_id: hotelId, active: true }); };
  const startEdit = (r: RoomType) => { setEditing(r); setForm({ ...r }); };

  const save = async () => {
    if (!form.name) return alert('Nome é obrigatório');
    setLoading(true);
    try {
      if (editing) {
        await functionsApi.updateRoomType(form);
      } else {
        await functionsApi.createRoomType(form);
      }
      setForm({}); setEditing(null);
      await load();
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  const remove = async (id?: string) => {
    if (!id) return; if (!confirm('Excluir tipo de quarto?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteRoomType(id);
      await load();
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tipos de Quarto</CardTitle>
        <p className="text-sm text-muted-foreground">Gerencie categorias de quartos, capacidade e preço padrão.</p>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button onClick={startCreate}>+ Novo Tipo</Button>
          <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
        </div>

        {(editing !== null || form.name) && (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <Label>Nome</Label>
              <Input value={form.name || ''} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <Label>Preço base (R$)</Label>
              <Input value={String(form.price ?? '')} onChange={(e) => setForm(f => ({ ...f, price: e.target.value }))} />
            </div>
            <div>
              <Label>Máx. hóspedes</Label>
              <Input type="number" value={String(form.capacity ?? '')} onChange={(e) => setForm(f => ({ ...f, capacity: parseInt(e.target.value || '0') }))} />
            </div>
            <div>
              <Label>Leitos</Label>
              <Input type="number" value={String(form.beds ?? '')} onChange={(e) => setForm(f => ({ ...f, beds: parseInt(e.target.value || '0') }))} />
            </div>
            <div className="col-span-2">
              <Label>Descrição</Label>
              <Input value={form.description || ''} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="col-span-2 flex gap-2">
              <Button onClick={save} disabled={loading}>{editing ? 'Salvar' : 'Criar'}</Button>
              <Button variant="outline" onClick={() => { setEditing(null); setForm({}); }}>Cancelar</Button>
            </div>
          </div>
        )}

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Nome</th>
                <th>Preço</th>
                <th>Capacidade</th>
                <th>Leitos</th>
                <th>Ativo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(it => (
                <tr key={it.id} className="border-t">
                  <td className="py-2">{it.name}</td>
                  <td>R$ {Number((it as any).base_price ?? (it as any).price ?? 0).toFixed(2)}</td>
                  <td>{(it as any).max_guests ?? (it as any).capacity}</td>
                  <td>{it.beds}</td>
                  <td>{it.active ? 'Sim' : 'Não'}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => startEdit(it)}>Editar</Button>
                    <Button variant="link" onClick={() => remove(it.id)}>Excluir</Button>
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
