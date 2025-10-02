import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

const VALID_STATUSES = new Set(["pending","approved","rejected","refunded","cancelled"]);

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
    const reservation_id = url.searchParams.get('reservation_id');
    const status = url.searchParams.get('status');

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await client.from('payments').select('*').eq('id', id).maybeSingle();
        if (error && error.code !== 'PGRST116') return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q:any = client.from('payments').select('*');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      if (reservation_id) q = q.eq('reservation_id', reservation_id);
      if (status && VALID_STATUSES.has(status)) q = q.eq('status', status);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(200);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      if (!body.hotel_id || !body.reservation_id) {
        return cors(new Response(JSON.stringify({ error: 'hotel_id_and_reservation_id_required' }), { status: 400 }));
      }
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return cors(new Response(JSON.stringify({ error: 'invalid_amount' }), { status: 400 }));
      }
      const currency = typeof body.currency === 'string' && body.currency ? body.currency : 'BRL';
      const provider = typeof body.provider === 'string' && body.provider ? body.provider : 'manual';
      const statusVal = typeof body.status === 'string' && VALID_STATUSES.has(body.status) ? body.status : 'pending';

      const payload:any = {
        hotel_id: String(body.hotel_id),
        reservation_id: String(body.reservation_id),
        amount,
        currency,
        provider,
        status: statusVal,
        provider_payment_id: body.provider_payment_id ?? null,
        raw: body.raw ?? {},
      };

      const { data, error } = await client.from('payments').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));

      if (statusVal === 'approved') {
        await client.from('reservations').update({ status: 'paid' }).eq('id', payload.reservation_id);
      }

      return cors(new Response(JSON.stringify({ ok:true, data }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      const targetId = id || body.id;
      if (!targetId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const update:any = {};
      if (body.amount !== undefined) {
        const val = Number(body.amount);
        if (!Number.isFinite(val) || val <= 0) return cors(new Response(JSON.stringify({ error: 'invalid_amount' }), { status: 400 }));
        update.amount = val;
      }
      if (body.currency !== undefined) update.currency = String(body.currency || 'BRL');
      if (body.provider !== undefined) update.provider = String(body.provider || 'manual');
      if (body.status !== undefined) {
        if (!VALID_STATUSES.has(String(body.status))) return cors(new Response(JSON.stringify({ error: 'invalid_status' }), { status: 400 }));
        update.status = String(body.status);
      }
      if (body.provider_payment_id !== undefined) update.provider_payment_id = body.provider_payment_id ?? null;
      if (body.raw !== undefined) update.raw = body.raw ?? {};

      const { data, error } = await client.from('payments').update(update).eq('id', targetId).select();
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));

      if (update.status === 'approved') {
        const row = Array.isArray(data) ? data[0] : data;
        if (row?.reservation_id) await client.from('reservations').update({ status: 'paid' }).eq('id', row.reservation_id);
      }

      return cors(new Response(JSON.stringify({ ok:true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('payments').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok:true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 }));
  } catch (e:any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
