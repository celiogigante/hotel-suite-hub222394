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
        const { data, error } = await client.from('room_types').select('*').eq('id', id).maybeSingle();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q = client.from('room_types').select('*');
      if (hotel_id) q = (q as any).eq('hotel_id', hotel_id);
      const { data, error } = await q.order('created_at', { ascending: true });
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      // Map incoming payload to schema columns
      const payload = {
        hotel_id: body.hotel_id,
        name: body.name,
        description: body.description || null,
        base_price: body.price ?? body.base_price ?? 0,
        max_guests: body.capacity ?? body.max_guests ?? 1,
        amenities: Array.isArray(body.amenities) ? body.amenities : [],
        images: Array.isArray(body.images) ? body.images : [],
        is_active: body.active !== undefined ? !!body.active : true,
        published: body.published !== undefined ? !!body.published : true,
      } as any;
      const { data, error } = await client.from('room_types').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const update: any = {};
      if (body.name !== undefined) update.name = body.name;
      if (body.description !== undefined) update.description = body.description;
      if (body.price !== undefined || body.base_price !== undefined) update.base_price = body.price ?? body.base_price;
      if (body.capacity !== undefined || body.max_guests !== undefined) update.max_guests = body.capacity ?? body.max_guests;
      if (body.amenities !== undefined) update.amenities = Array.isArray(body.amenities) ? body.amenities : [];
      if (body.images !== undefined) update.images = Array.isArray(body.images) ? body.images : [];
      if (body.active !== undefined) update.is_active = !!body.active;
      if (body.published !== undefined) update.published = !!body.published;
      const { data, error } = await client.from('room_types').update(update).eq('id', body.id).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('room_types').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
