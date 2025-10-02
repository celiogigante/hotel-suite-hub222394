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
    const room_type_id = url.searchParams.get('room_type_id');
    const hotel_id = url.searchParams.get('hotel_id');

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await client.from('rooms').select('*').eq('id', id).maybeSingle();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        // Normalize response field name for UI: expose room_number if only number exists
        const normalized = data ? { ...data, room_number: (data as any).room_number ?? (data as any).number } : data;
        return cors(new Response(JSON.stringify({ ok: true, data: normalized }), { status: 200 }));
      }
      let q:any = client.from('rooms').select('*');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      if (room_type_id) q = q.eq('room_type_id', room_type_id);
      const { data, error } = await q.order('number', { ascending: true });
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      const normalized = (data || []).map((r: any) => ({ ...r, room_number: r.room_number ?? r.number }));
      return cors(new Response(JSON.stringify({ ok: true, data: normalized }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      const payload: any = {
        hotel_id: body.hotel_id,
        room_type_id: body.room_type_id,
        number: body.room_number ?? body.number,
        floor: body.floor ?? null,
        is_active: body.is_active !== undefined ? !!body.is_active : true,
      };
      const { data, error } = await client.from('rooms').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      const normalized = (data || []).map((r: any) => ({ ...r, room_number: r.room_number ?? r.number }));
      return cors(new Response(JSON.stringify({ ok: true, data: normalized }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const update: any = {};
      if (body.room_type_id !== undefined) update.room_type_id = body.room_type_id;
      if (body.room_number !== undefined || body.number !== undefined) update.number = body.room_number ?? body.number;
      if (body.floor !== undefined) update.floor = body.floor;
      if (body.is_active !== undefined) update.is_active = !!body.is_active;
      const { data, error } = await client.from('rooms').update(update).eq('id', body.id).select();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      const normalized = (data || []).map((r: any) => ({ ...r, room_number: r.room_number ?? r.number }));
      return cors(new Response(JSON.stringify({ ok: true, data: normalized }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('rooms').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
