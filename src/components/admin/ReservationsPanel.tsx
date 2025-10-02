import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';

type Reservation = {
  id: string;
  reservation_code: string;
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  check_in: string;
  check_out: string;
  guests?: number;
  nights?: number;
  total?: number;
  status?: string;
  room_id?: string;
};

export default function ReservationsPanel({ hotelId }: { hotelId: string }) {
  const [items, setItems] = useState<Reservation[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState<Partial<Reservation>>({ hotel_id: hotelId });

  const load = async () => {
    setLoading(true);
    try {
      const { data: r } = await (supabase as any).from('reservations').select('*').eq('hotel_id', hotelId).order('created_at', { ascending: false }).limit(200);
      if (r) setItems(r);
      const { data: rm } = await (supabase as any).from('rooms').select('*').eq('hotel_id', hotelId).order('room_number');
      if (rm) setRooms(rm);
    } catch (e) {}
    setLoading(false);
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId]);

  const create = async () => {
    if (!form.customer_name || !form.check_in || !form.check_out) return alert('Preencha nome, check-in e check-out');
    setLoading(true);
    try {
      // generate code
      const code = 'R-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      const payload = {
        hotel_id: hotelId,
        reservation_code: code,
        customer_name: form.customer_name,
        customer_email: form.customer_email || null,
        customer_phone: form.customer_phone || null,
        check_in: form.check_in,
        check_out: form.check_out,
        guests: form.guests || 1,
        total: form.total || 0,
        status: 'booked',
      };
      const { data, error } = await (supabase as any).from('reservations').insert(payload).select();
      if (error) { alert(error.message); }
      else { setForm({}); await load(); }
    } catch (e:any) { alert(e.message); }
    setLoading(false);
  };

  const updateStatus = async (id: string, status: string, roomId?: string) => {
    setLoading(true);
    try {
      const { error } = await (supabase as any).from('reservations').update({ status, room_id: roomId || null }).eq('id', id);
      if (error) alert(error.message);
      await load();
    } catch (e:any) { alert(e.message); }
    setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reservas</CardTitle>
        <p className="text-sm text-muted-foreground">Liste, crie e gerencie reservas; faça check-in/check-out.</p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div>
            <Label>Nome do Cliente</Label>
            <Input value={form.customer_name || ''} onChange={(e) => setForm(f => ({ ...f, customer_name: e.target.value }))} />
          </div>
          <div>
            <Label>Check-in</Label>
            <Input type="date" value={form.check_in || ''} onChange={(e) => setForm(f => ({ ...f, check_in: e.target.value }))} />
          </div>
          <div>
            <Label>Check-out</Label>
            <Input type="date" value={form.check_out || ''} onChange={(e) => setForm(f => ({ ...f, check_out: e.target.value }))} />
          </div>
        </div>
        <div className="flex gap-2 mb-6">
          <Button onClick={create} disabled={loading}>Criar Reserva</Button>
          <Button variant="outline" onClick={load}>Atualizar</Button>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Código</th>
                <th>Cliente</th>
                <th>Período</th>
                <th>Status</th>
                <th>Quarto</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(r => (
                <tr key={r.id} className="border-t">
                  <td className="py-2">{r.reservation_code}</td>
                  <td>{r.customer_name} {r.customer_email ? `• ${r.customer_email}` : ''}</td>
                  <td>{r.check_in} → {r.check_out}</td>
                  <td>{r.status}</td>
                  <td>{rooms.find(x => x.id === r.room_id)?.room_number || '-'}</td>
                  <td className="text-right">
                    {r.status !== 'checked_in' && (
                      <Button size="sm" onClick={() => updateStatus(r.id, 'checked_in', rooms.find(x => x.room_type_id)?.id)}>Check-in</Button>
                    )}
                    {r.status === 'checked_in' && (
                      <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, 'checked_out')}>Check-out</Button>
                    )}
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
