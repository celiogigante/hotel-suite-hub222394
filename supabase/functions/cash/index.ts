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
    const hotel_id = url.searchParams.get('hotel_id');
    const type = url.searchParams.get('type'); // 'in' | 'out'
    const from = url.searchParams.get('from'); // YYYY-MM-DD
    const to = url.searchParams.get('to'); // YYYY-MM-DD

    if (req.method === 'GET') {
      let q:any = client.from('cash_movements').select('*');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      if (type && (type === 'in' || type === 'out')) q = q.eq('type', type);
      if (from) q = q.gte('created_at', `${from}T00:00:00`);
      if (to) q = q.lte('created_at', `${to}T23:59:59`);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(500);
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      const total_in = (data || []).filter((r:any)=>r.type==='in').reduce((a:number,b:any)=>a+Number(b.amount||0),0);
      const total_out = (data || []).filter((r:any)=>r.type==='out').reduce((a:number,b:any)=>a+Number(b.amount||0),0);
      const balance = total_in - total_out;
      return cors(new Response(JSON.stringify({ ok:true, data, summary: { total_in, total_out, balance } }), { status: 200 }));
    }

    let body:any = {};
    try { body = await req.json(); } catch {}

    if (req.method === 'POST') {
      const payload:any = {
        hotel_id: body.hotel_id,
        type: body.type === 'out' ? 'out' : 'in',
        amount: Number(body.amount || 0),
        description: body.description || null,
        reservation_id: body.reservation_id || null,
        payment_id: body.payment_id || null,
        created_by: body.created_by || null,
      };
      if (!payload.hotel_id) return cors(new Response(JSON.stringify({ ok:false, error: 'hotel_id_required' }), { status: 400 }));
      if (!(payload.amount > 0)) return cors(new Response(JSON.stringify({ ok:false, error: 'invalid_amount' }), { status: 400 }));
      const { data, error } = await client.from('cash_movements').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok:true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ ok:false, error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('cash_movements').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok:true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e:any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
