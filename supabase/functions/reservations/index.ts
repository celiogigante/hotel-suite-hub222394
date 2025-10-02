import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  try {
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || '';
    if (!SERVICE_KEY || !SUPABASE_URL) return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4?dts");
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    const hotel_id = url.searchParams.get('hotel_id');

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await client.from('reservations').select('*').eq('id', id).maybeSingle();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q:any = client.from('reservations').select('*');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(200);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      // create reservation
      const payload = {
        hotel_id: body.hotel_id,
        reservation_code: body.reservation_code || ('R-' + Math.random().toString(36).slice(2,8).toUpperCase()),
        customer_name: body.customer_name,
        customer_email: body.customer_email || null,
        customer_phone: body.customer_phone || null,
        check_in: body.check_in,
        check_out: body.check_out,
        guests: body.guests || 1,
        total: body.total || 0,
        status: body.status || 'booked',
        room_id: body.room_id || null,
        metadata: body.metadata || {},
      };
      const { data, error } = await client.from('reservations').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const idv = body.id;
      delete body.id;
      const { data, error } = await client.from('reservations').update(body).eq('id', idv).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('reservations').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
