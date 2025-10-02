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
    const published = url.searchParams.get('published');

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await client.from('home_room_cards').select('*').eq('id', id).maybeSingle();
        if (error && error.code !== 'PGRST116') return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q:any = client.from('home_room_cards').select('*');
      if (published !== null) {
        if (["true","1","false","0"].includes(published)) {
          q = q.eq('published', published === 'true' || published === '1');
        }
      }
      const { data, error } = await q.order('sort_order', { ascending: true }).order('created_at', { ascending: false });
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      if (!body.name || !body.image_url) return cors(new Response(JSON.stringify({ error: 'name_and_image_url_required' }), { status: 400 }));
      const payload:any = {
        name: String(body.name),
        image_url: String(body.image_url),
        description: body.description ?? null,
        price: typeof body.price === 'number' ? body.price : (Number(body.price) || 0),
        size: body.size ?? null,
        guests: body.guests === undefined ? null : Number(body.guests),
        amenities: Array.isArray(body.amenities) ? body.amenities : null,
        features: Array.isArray(body.features) ? body.features : null,
        published: body.published === undefined ? false : Boolean(body.published),
        sort_order: body.sort_order === undefined ? null : Number(body.sort_order),
      };
      const { data, error } = await client.from('home_room_cards').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok:true, data }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const update:any = {};
      if (body.name !== undefined) update.name = body.name;
      if (body.image_url !== undefined) update.image_url = body.image_url;
      if (body.description !== undefined) update.description = body.description;
      if (body.price !== undefined) update.price = Number(body.price) || 0;
      if (body.size !== undefined) update.size = body.size;
      if (body.guests !== undefined) update.guests = Number(body.guests);
      if (body.amenities !== undefined) update.amenities = Array.isArray(body.amenities) ? body.amenities : null;
      if (body.features !== undefined) update.features = Array.isArray(body.features) ? body.features : null;
      if (body.published !== undefined) update.published = Boolean(body.published);
      if (body.sort_order !== undefined) update.sort_order = Number(body.sort_order);
      const { data, error } = await client.from('home_room_cards').update(update).eq('id', body.id).select();
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok:true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('home_room_cards').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok:false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok:true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 }));
  } catch (e:any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
