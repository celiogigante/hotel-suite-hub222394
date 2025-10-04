import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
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

    // parse JSON or fallback to form-encoded parsing
    let body: any = {};
    try {
      body = await req.json().catch(() => ({}));
    } catch {}
    if (!body || Object.keys(body).length === 0) {
      try {
        const text = await req.text();
        if (text && text.trim()) {
          // try urlencoded
          const params = new URLSearchParams(text);
          if (params.has('id') || params.has('_method')) {
            body = Object.fromEntries(params.entries());
          } else {
            // try parse as JSON string
            try { body = JSON.parse(text); } catch {}
          }
        }
      } catch {}
    }

    if (req.method === 'POST') {
      // Support tunneled deletes via form POST (_method=DELETE)
      if ((body && (body._method === 'DELETE' || body._method === 'delete')) || (body && body.action === 'delete')) {
        const delId = id || (body && body.id);
        if (!delId) return cors(new Response(JSON.stringify({ ok: false, error: 'missing id' }), { status: 400 }));
        const { data: existing, error: exErr } = await client.from('room_charges').select('*').eq('id', delId).maybeSingle();
        if (exErr) return cors(new Response(JSON.stringify({ ok: false, error: exErr.message }), { status: 500 }));
        if (!existing) return cors(new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404 }));

        const { error: delErr } = await client.from('room_charges').delete().eq('id', delId);
        if (delErr) return cors(new Response(JSON.stringify({ ok: false, error: delErr.message }), { status: 500 }));

        // update reservation total_amount from sum of room_charges.total
        try {
          const { data: sumRes2, error: sumErr2 } = await client
            .from('room_charges')
            .select('total')
            .eq('reservation_id', existing.reservation_id);
          if (!sumErr2) {
            const sum2 = (sumRes2 || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
            await client.from('reservations').update({ total_amount: sum2 }).eq('id', existing.reservation_id);
          }
        } catch {}

        return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
      }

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

      // update reservation total_amount from sum of room_charges.total
      const { data: sumRes, error: sumErr } = await client
        .from('room_charges')
        .select('total')
        .eq('reservation_id', body.reservation_id);
      if (!sumErr) {
        const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
        await client.from('reservations').update({ total_amount: sum }).eq('id', body.reservation_id);
      }

      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      // delete a charge by id (query or body)
      const delId = id || (body && body.id);
      if (!delId) return cors(new Response(JSON.stringify({ ok: false, error: 'missing id' }), { status: 400 }));
      const { data: existing, error: exErr } = await client.from('room_charges').select('*').eq('id', delId).maybeSingle();
      if (exErr) return cors(new Response(JSON.stringify({ ok: false, error: exErr.message }), { status: 500 }));
      if (!existing) return cors(new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404 }));

      const { error: delErr } = await client.from('room_charges').delete().eq('id', delId);
      if (delErr) return cors(new Response(JSON.stringify({ ok: false, error: delErr.message }), { status: 500 }));

      // update reservation total_amount from sum of room_charges.total
      try {
        const { data: sumRes2, error: sumErr2 } = await client
          .from('room_charges')
          .select('total')
          .eq('reservation_id', existing.reservation_id);
        if (!sumErr2) {
          const sum2 = (sumRes2 || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
          await client.from('reservations').update({ total_amount: sum2 }).eq('id', existing.reservation_id);
        }
      } catch {}

      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
