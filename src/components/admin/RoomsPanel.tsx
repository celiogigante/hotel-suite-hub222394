import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import functionsApi from '@/lib/functionsApi';
import { useToast } from '@/hooks/use-toast';

type Room = {
  id: string;
  hotel_id: string;
  room_type_id?: string;
  room_number: string;
  floor?: number;
  status?: string;
};

export default function RoomsPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [items, setItems] = useState<Room[]>([]);
  const [types, setTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Partial<Room>>({ hotel_id: hotelId, status: 'available' });

  const load = async () => {
    setLoading(true);
    try {
      const t = await functionsApi.getRoomTypes(hotelId);
      if (t?.data) setTypes(t.data as any[]);
      const r = await functionsApi.getRooms({ hotel_id: hotelId });
      if (r?.data) setItems(r.data as Room[]);
    } catch (e: any) {
      console.error('RoomsPanel.load error', e);
      try { toast({ title: 'Erro ao carregar quartos via Functions (fallback)', description: e?.message || String(e), variant: 'destructive' }); } catch {}
      // Fallback: try direct Supabase client if functions endpoint is unreachable
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        const [{ data: tdata, error: terr }, { data: rdata, error: rerr }] = await Promise.all([
          (supabase as any).from('room_types').select('*').eq('hotel_id', hotelId),
          (supabase as any).from('rooms').select('*').eq('hotel_id', hotelId),
        ]);
        if (terr) console.warn('Supabase room_types error', terr);
        if (rerr) console.warn('Supabase rooms error', rerr);
        if (tdata) setTypes(tdata as any[]);
        if (rdata) setItems(rdata as Room[]);
        try { toast({ title: 'Dados carregados via Supabase', description: 'Usando fallback direto ao banco', variant: 'default' }); } catch {}
      } catch (innerErr) {
        console.error('RoomsPanel fallback error', innerErr);
      }
    }
    setLoading(false);
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId]);

  const save = async () => {
    if (!form.room_number) return alert('Número do quarto é obrigatório');
    setLoading(true);
    try {
      if (form.id) {
        await functionsApi.updateRoom(form);
      } else {
        await functionsApi.createRoom(form);
      }
      setForm({ hotel_id: hotelId, status: 'available' });
      await load();
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  const remove = async (id?: string) => {
    if (!id) return; if (!confirm('Excluir quarto?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteRoom(id);
      await load();
    } catch (e: any) {
      alert(e.message || String(e));
    }
    setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quartos</CardTitle>
        <p className="text-sm text-muted-foreground">Gerencie os quartos individuais e seu status.</p>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button onClick={() => setForm({ hotel_id: hotelId, status: 'available' })}>+ Novo Quarto</Button>
          <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          <div>
            <Label>Número</Label>
            <Input value={form.room_number || ''} onChange={(e) => setForm(f => ({ ...f, room_number: e.target.value }))} />
          </div>
          <div>
            <Label>Tipo</Label>
            <Select value={form.room_type_id || ''} onChange={(e) => setForm(f => ({ ...f, room_type_id: e.target.value }))}>
              <option value="">-- selecione --</option>
              {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status || 'available'} onChange={(e) => setForm(f => ({ ...f, status: e.target.value }))}>
              <option value="available">available</option>
              <option value="occupied">occupied</option>
              <option value="reserved">reserved</option>
              <option value="maintenance">maintenance</option>
            </Select>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <Button onClick={save}>Salvar</Button>
          <Button variant="outline" onClick={() => setForm({ hotel_id: hotelId, status: 'available' })}>Limpar</Button>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Número</th>
                <th>Tipo</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(r => (
                <tr key={r.id} className="border-t">
                  <td className="py-2">{r.room_number}</td>
                  <td>{types.find(t => t.id === r.room_type_id)?.name || '-'}</td>
                  <td>{r.status}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => setForm(r)}>Editar</Button>
                    <Button variant="link" onClick={() => remove(r.id)}>Excluir</Button>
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
