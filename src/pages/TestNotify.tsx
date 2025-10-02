import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/integrations/supabase/client';

const buildFunctionUrl = (fnName: string) => {
  try {
    const url = new URL(SUPABASE_URL);
    const host = url.hostname; // e.g. project.supabase.co
    if (host.includes('.functions.')) return `${url.origin}/functions/v1/${fnName}`;
    const parts = host.split('.');
    const supabaseIndex = parts.findIndex(p => p === 'supabase');
    if (supabaseIndex !== -1) {
      // insert 'functions' before 'supabase'
      const newHostParts = [...parts];
      newHostParts.splice(supabaseIndex, 0, 'functions');
      const functionsHost = newHostParts.join('.');
      return `${url.protocol}//${functionsHost}/functions/v1/${fnName}`;
    }
    return `${url.origin}/functions/v1/${fnName}`;
  } catch (e) {
    // fallback
    try { return SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co').replace(/\/$/, '') + `/functions/v1/${fnName}`; } catch { return SUPABASE_URL.replace(/\/$/, '') + `/functions/v1/${fnName}`; }
  }
};

const TestNotify = () => {
  const [hotelId, setHotelId] = useState<string>(localStorage.getItem('current_hotel') ? JSON.parse(String(localStorage.getItem('current_hotel'))).id : '');
  const [reservationId, setReservationId] = useState<string>('e2e-' + Math.random().toString(36).slice(2, 8));
  const [adminEmail, setAdminEmail] = useState<string>('seu@hotel.com');
  const [customerEmail, setCustomerEmail] = useState<string>('cliente+test@example.com');
  const [domain, setDomain] = useState<string>('vippromozone.com');
  const [sendSubdomain, setSendSubdomain] = useState<string>('');

  const [authToken, setAuthToken] = useState<string>(''); // optional service role or function token
  const [resendKey, setResendKey] = useState<string>(''); // for direct Resend tests

  const [loading, setLoading] = useState(false);
  const [resendResult, setResendResult] = useState<any>(null);
  const [funcResult, setFuncResult] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[] | null>(null);

  // Quick test states
  const [quickEmail, setQuickEmail] = useState<string>('cliente+test@example.com');
  const [quickResult, setQuickResult] = useState<any>(null);
  const [quickLoading, setQuickLoading] = useState<boolean>(false);

  // builds headers for function calls
  // IMPORTANT: avoid sending automatic publishable key or 'Content-Type' to prevent CORS preflight from non-matching origins.
  // Only include Authorization if user explicitly provided authToken.
  const buildHeaders = () => {
    const headers: Record<string,string> = {};
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    return headers;
  };

  // Test Resend via server-side function to avoid CORS. Requires test-resend Edge Function deployed with RESEND_API_KEY secret.
  const testResendDirect = async () => {
    setResendResult(null);
    const fnUrl = buildFunctionUrl('test-resend');
    const payload: any = {
      to: adminEmail,
      subject: 'Test Resend',
      html: '<p>test</p>',
      domain: domain || undefined,
    };
    if (sendSubdomain) payload.send_subdomain = sendSubdomain;

    try {
      const headers = buildHeaders();
      const fetchOptions: any = { method: 'POST', body: JSON.stringify(payload) };
      if (Object.keys(headers).length) fetchOptions.headers = headers;
      const res = await fetch(fnUrl, fetchOptions);
      let data: any = null;
      try { data = await res.json(); } catch { data = { rawText: await res.text() }; }
      setResendResult({ url: fnUrl, status: res.status, ok: res.ok, data });
      if (!res.ok) console.error('test-resend returned non-ok:', res.status, data);
    } catch (e: any) { console.error('testResendDirect failed', e); setResendResult({ error: String(e?.message || e), url: fnUrl }); }
  };

  // Quick send: just provide email and hit send — try supabase.functions.invoke first, fallback to fetch
  const quickSend = async () => {
    setQuickResult(null);
    setQuickLoading(true);
    const payload: any = {
      to: quickEmail,
      subject: 'Quick Test Email',
      html: `<p>Quick test sent to ${quickEmail}</p>`,
      domain: domain || undefined,
    };
    if (sendSubdomain) payload.send_subdomain = sendSubdomain;

    // try supabase.functions.invoke (handles auth/CORS via client)
    try {
      if ((supabase as any)?.functions?.invoke) {
        const invokeRes: any = await (supabase as any).functions.invoke('test-resend', { method: 'POST', body: JSON.stringify(payload) });
        // supabase v2 returns { data, error }
        const { data, error } = invokeRes || {};
        if (error) {
          console.error('supabase.functions.invoke error', error);
          // do not return here — fall back to direct fetch so preview/sandbox origins can still call the function
          // set a transient result so the UI shows something
          setQuickResult({ warning: 'invoke_error', error: error?.message || error, data });
        } else {
          // try to parse JSON data if string
          let parsed = data;
          try { parsed = typeof data === 'string' ? JSON.parse(data) : data; } catch {}
          setQuickResult({ ok: true, data: parsed });
          return; // success, no need to fallback
        }
      }
    } catch (e: any) {
      console.warn('supabase.functions.invoke failed, falling back to direct fetch', e);
    }

    // fallback to direct fetch
    const fnUrl = buildFunctionUrl('test-resend');
    try {
      const headers = buildHeaders();
      const fetchOptions: any = { method: 'POST', body: JSON.stringify(payload) };
      if (Object.keys(headers).length) fetchOptions.headers = headers;
      const res = await fetch(fnUrl, fetchOptions);
      let data: any = null;
      try { data = await res.json(); } catch { data = { rawText: await res.text() }; }
      setQuickResult({ url: fnUrl, status: res.status, ok: res.ok, data });
      if (!res.ok) console.error('quickSend non-ok', res.status, data);
    } catch (e: any) { console.error('quickSend failed', e); setQuickResult({ error: String(e?.message || e), url: fnUrl }); }
    finally { setQuickLoading(false); }
  };

  // Test Edge Function invocation
  const testEdgeFunction = async () => {
    setFuncResult(null);
    setNotifications(null);
    setLoading(true);
    try {
      const fnUrl = buildFunctionUrl('notify-reservation');
      const payload: any = {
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
        domain: domain || undefined,
      };
      if (sendSubdomain) payload.send_subdomain = sendSubdomain;

      const headers = buildHeaders();
      const fetchOptions: any = { method: 'POST', body: JSON.stringify(payload) };
      if (Object.keys(headers).length) fetchOptions.headers = headers;
      const res = await fetch(fnUrl, fetchOptions);
      let data: any = null;
      try { data = await res.json(); } catch { data = { rawText: await res.text() }; }
      setFuncResult({ url: fnUrl, status: res.status, ok: res.ok, data });

      // fetch notifications
      try {
        if (authToken) {
          const resp = await fetch(`${SUPABASE_URL}/rest/v1/notifications?reservation_id=eq.${reservationId}&select=*`, { headers: { apikey: authToken, Authorization: `Bearer ${authToken}` } });
          const json = await resp.json();
          setNotifications(Array.isArray(json) ? json : []);
        } else {
          const { data: nots, error } = await supabase.from('notifications').select('*').eq('reservation_id', reservationId).order('created_at', { ascending: false }).limit(10);
          setNotifications(nots || []);
        }
      } catch (err) { console.error('fetch notifications failed', err); setNotifications([]); }

    } catch (e: any) { console.error('testEdgeFunction failed', e); setFuncResult({ error: String(e?.message || e) }); }
    finally { setLoading(false); }
  };

  // Fetch notifications only
  const fetchNotifications = async () => {
    setNotifications(null);
    try {
      if (authToken) {
        const resp = await fetch(`${SUPABASE_URL}/rest/v1/notifications?reservation_id=eq.${reservationId}&select=*`, { headers: { apikey: authToken, Authorization: `Bearer ${authToken}` } });
        const json = await resp.json();
        setNotifications(Array.isArray(json) ? json : []);
      } else {
        const { data: nots } = await supabase.from('notifications').select('*').eq('reservation_id', reservationId).order('created_at', { ascending: false }).limit(10);
        setNotifications(nots || []);
      }
    } catch (e) { console.error('fetchNotifications error', e); setNotifications([]); }
  };

  return (
    <div className="min-h-screen p-6">
      <Card className="max-w-3xl mx-auto">
        <CardHeader>
          <CardTitle>Teste: notify-reservation (step-by-step)</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Quick single-email tester */}
          <div className="mb-6">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label>Enviar teste rápido para e-mail</Label>
                <Input value={quickEmail} onChange={(e) => setQuickEmail(e.target.value)} placeholder="cliente+test@example.com" />
              </div>
              <div className="flex-shrink-0">
                <Button onClick={quickSend} disabled={quickLoading} className="bg-accent hover:bg-accent-hover text-accent-foreground">{quickLoading ? 'Enviando...' : 'Enviar teste'}</Button>
              </div>
            </div>
            <div className="mt-3">
              <pre className="text-xs bg-muted/20 p-3 rounded">{JSON.stringify(quickResult, null, 2)}</pre>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Hotel ID</Label>
                <Input value={hotelId || ''} onChange={(e) => setHotelId(e.target.value)} placeholder="hotel id" />
              </div>
              <div>
                <Label>Reservation ID</Label>
                <Input value={reservationId} onChange={(e) => setReservationId(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Admin E-mail</Label>
                <Input value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
              </div>
              <div>
                <Label>Customer E-mail</Label>
                <Input value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
              </div>
            </div>

            <div>
              <Label>Domain (hotel domain)</Label>
              <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="vippromozone.com" />
            </div>

            <div>
              <Label>Explicit send_subdomain override (optional, e.g. send.www.vippromozone.com)</Label>
              <Input value={sendSubdomain} onChange={(e) => setSendSubdomain(e.target.value)} placeholder="send.www.vippromozone.com" />
            </div>

            <div>
              <Label>Optional Authorization/token (SERVICE_ROLE or function token) — used for function call and notifications query</Label>
              <Input value={authToken} onChange={(e) => setAuthToken(e.target.value)} placeholder="Paste token here (do not commit)" />
            </div>

            <div>
              <Label>RESEND API Key (for direct Resend test) — do NOT commit</Label>
              <Input value={resendKey} onChange={(e) => setResendKey(e.target.value)} placeholder="sk_live_xxx (paste locally)" />
            </div>

            <div className="flex gap-3">
              <Button onClick={testResendDirect} className="bg-secondary hover:bg-secondary-hover text-secondary-foreground">Test Resend Direct</Button>
              <Button onClick={testEdgeFunction} disabled={loading} className="bg-primary hover:bg-primary-hover text-primary-foreground">{loading ? 'Testing...' : 'Test Edge Function'}</Button>
              <Button onClick={fetchNotifications} className="bg-muted hover:bg-muted-foreground text-muted-foreground">Fetch Notifications</Button>
            </div>

            <div>
              <h4 className="font-medium">Resend direct result</h4>
              <pre className="text-xs bg-muted/20 p-3 rounded">{JSON.stringify(resendResult, null, 2)}</pre>
            </div>

            <div>
              <h4 className="font-medium">Edge function result</h4>
              <pre className="text-xs bg-muted/20 p-3 rounded">{JSON.stringify(funcResult, null, 2)}</pre>
            </div>

            <div>
              <h4 className="font-medium">Notifications (by reservation_id)</h4>
              {notifications === null ? (
                <div className="text-sm text-muted-foreground">Nenhuma busca executada</div>
              ) : notifications.length === 0 ? (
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
