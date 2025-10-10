function cors(res: Response) {
  const headers = new Headers(res.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  headers.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));

  try {
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
    if (!SERVICE_KEY || !SUPABASE_URL) {
      return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));
    }

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4?dts');
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const url = new URL(req.url);
    const hotelId = url.searchParams.get('hotel_id');

    if (req.method === 'GET') {
      if (!hotelId) return cors(new Response(JSON.stringify({ error: 'hotel_id_required' }), { status: 400 }));
      const { data, error } = await client.from('text_strings').select('*').eq('hotel_id', hotelId).order('created_at', { ascending: true });
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));
    if (req.method === 'POST' || req.method === 'PUT') {
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) return cors(new Response(JSON.stringify({ error: 'items_required' }), { status: 400 }));

      // normalize payload rows
      const rows = items.map((it: any) => ({
        hotel_id: it.hotel_id,
        key: it.key,
        type: it.type || (it['data-text-type'] || 'unknown'),
        component_path: it.component_path || null,
        locale: it.locale || 'pt',
        content: it.content || null,
      }));

      const { data, error } = await client.from('text_strings').upsert(rows, { onConflict: 'hotel_id,key,locale' }).select();
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const id = body.id || url.searchParams.get('id');
      if (!id) return cors(new Response(JSON.stringify({ error: 'id_required' }), { status: 400 }));
      const { error } = await client.from('text_strings').delete().eq('id', id);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 }));
  } catch (err: any) {
    return cors(new Response(JSON.stringify({ error: String(err?.message || err) }), { status: 500 }));
  }
});
