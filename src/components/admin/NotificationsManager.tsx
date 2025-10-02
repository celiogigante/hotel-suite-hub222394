import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

type Notif = {
  id: string;
  created_at: string;
  hotel_id: string;
  provider: string;
  template: string;
  to_email: string | null;
  status: string;
  payload: any;
};

export default function NotificationsManager({ hotelId }: { hotelId: string }) {
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase as any).from('notifications').select('*').eq('hotel_id', hotelId).order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      setItems(data || []);
    } catch (e:any) { alert(e.message); }
    setLoading(false);
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId]);

  const remove = async (id?: string) => {
    if (!id) return; if (!confirm('Excluir notificação?')) return;
    setLoading(true);
    const { error } = await (supabase as any).from('notifications').delete().eq('id', id);
    if (error) alert(error.message);
    await load(); setLoading(false);
  };

  const retry = async (id?: string) => {
    if (!id) return;
    setLoading(true);
    try {
      // simple retry: set status to queued
      const { error } = await (supabase as any).from('notifications').update({ status: 'queued' }).eq('id', id);
      if (error) throw error;
      await load();
    } catch (e:any) { alert(e.message); }
    setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notificações</CardTitle>
        <p className="text-sm text-muted-foreground">Listagem e ações sobre notificações (reenvio, exclusão).</p>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button onClick={load}>Atualizar</Button>
        </div>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Data</th>
                <th>Tipo</th>
                <th>Destinatário</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(n => (
                <tr key={n.id} className="border-t">
                  <td className="py-2">{new Date(n.created_at).toLocaleString()}</td>
                  <td>{n.provider} • {n.template}</td>
                  <td>{n.to_email || '-'}</td>
                  <td>{n.status}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => retry(n.id)}>Reenviar</Button>
                    <Button variant="link" onClick={() => remove(n.id)}>Excluir</Button>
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
