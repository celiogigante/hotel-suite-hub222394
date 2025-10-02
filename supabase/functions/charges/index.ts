import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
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
    const reservation_id = url.searchParams.get('reservation_id');

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await client.from('room_charges').select('*').eq('id', id).maybeSingle();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q:any = client.from('room_charges').select('*');
      if (reservation_id) q = q.eq('reservation_id', reservation_id);
      const { data, error } = await q.order('created_at', { ascending: true }).limit(500);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      // add a charge
      const payload = {
        reservation_id: body.reservation_id,
        product_id: body.product_id || null,
        description: body.description || null,
        unit_price: body.unit_price || 0,
        quantity: body.quantity || 1,
        currency: body.currency || 'BRL',
      };
      const { data, error } = await client.from('room_charges').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));

      // update reservation total (sum charges)
      try {
        const { data: sums } = await client.from('room_charges').select('sum:sum(total)').eq('reservation_id', body.reservation_id).maybeSingle();
      } catch {}
      // simple approach: compute total from aggregation
      const { data: agg } = await client.rpc('get_reservation_total', { res_id: body.reservation_id }).catch(() => ({ data: null }));
      const newTotal = (agg && agg[0] && agg[0].total) ? agg[0].total : null;
      if (newTotal !== null) {
        await client.from('reservations').update({ total: newTotal }).eq('id', body.reservation_id);
      }

      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
