import React, { useState } from 'react';
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/integrations/supabase/client';
import { useHotel } from '@/hooks/useHotel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const TestNotify = () => {
  const { hotelId } = useHotel();
  const [loading, setLoading] = useState(false);
  const [reservationId, setReservationId] = useState('e2e-' + Math.random().toString(36).slice(2, 9));
  const [adminEmail, setAdminEmail] = useState('blgmgmail16@gmail.com');
  const [customerEmail, setCustomerEmail] = useState('cliente+test@example.com');
  const [result, setResult] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);

  const callFunction = async () => {
    setLoading(true);
    setResult(null);
    setNotifications([]);
    try {
      const url = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co') + '/functions/v1/notify-reservation';
      const hotelDomain = (window as any).localStorage && JSON.parse(localStorage.getItem('current_hotel') || 'null')?.domain;
      const payload = {
        hotel_id: hotelId || 'test-hotel-e2e',
        reservation_id: reservationId,
        to_admin: adminEmail,
        to_customer: customerEmail,
        customer_name: 'Teste Reserva',
        check_in: '2025-10-01',
        check_out: '2025-10-03',
        nights: 2,
        total: 400.0,
        room_type_name: 'Suíte Teste',
        hotel_name: 'Hotel Teste',
        domain: hotelDomain || 'reservas.local'
      } as any;

      // show payload for debugging
      setResult({ payload });

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify(payload),
      });

      let data: any = null;
      try {
        data = await res.json();
      } catch (e) {
        const text = await res.text();
        data = { rawText: text };
      }

      setResult(prev => ({ ...(prev || {}), response: { status: res.status, ok: res.ok, data } }));

      // try to fetch notifications for this reservation (may require anon key permissions)
      try {
        const { data: nots, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('reservation_id', reservationId)
          .order('created_at', { ascending: false })
          .limit(10);
        if (error) {
          setNotifications([]);
        } else {
          setNotifications(nots || []);
        }
      } catch (e) {
        setNotifications([]);
      }
    } catch (e: any) {
      setResult({ error: String(e.message || e) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-6">
      <Card className="max-w-3xl mx-auto">
        <CardHeader>
          <CardTitle>Teste: notify-reservation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <Label>Hotel ID</Label>
              <Input value={hotelId || 'test-hotel-e2e'} readOnly />
            </div>
            <div>
              <Label>Reservation ID</Label>
              <Input value={reservationId} onChange={(e) => setReservationId(e.target.value)} />
            </div>
            <div>
              <Label>Admin E-mail</Label>
              <Input value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
            </div>
            <div>
              <Label>Customer E-mail</Label>
              <Input value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
            </div>

            <div className="flex gap-3">
              <Button onClick={callFunction} disabled={loading} className="bg-primary hover:bg-primary-hover text-primary-foreground">
                {loading ? 'Enviando...' : 'Enviar notificação de teste'}
              </Button>
            </div>

            {result && (
              <div>
                <h4 className="font-medium">Resposta da função</h4>
                <pre className="text-xs bg-muted/20 p-3 rounded">{JSON.stringify(result, null, 2)}</pre>
              </div>
            )}

            <div>
              <h4 className="font-medium">Notifications (busca por reservation_id)</h4>
              {notifications.length === 0 ? (
                <div className="text-sm text-muted-foreground">Nenhuma notificação encontrada</div>
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div key={n.id} className="p-2 border rounded">
                      <div><strong>{n.template}</strong> • {n.status}</div>
                      <div className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString()}</div>
                      <pre className="text-xs mt-2 bg-muted/10 p-2 rounded">{JSON.stringify(n.payload, null, 2)}</pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TestNotify;
