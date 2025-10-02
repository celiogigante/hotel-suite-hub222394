import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== 'POST') return cors(new Response(JSON.stringify({ error: 'Use POST' }), { status: 405 }));
  try {
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || '';
    if (!SERVICE_KEY || !SUPABASE_URL) return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4?dts");
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const body = await req.json();
    const { reservation_id, action, room_id, clerk } = body;
    if (!reservation_id || !action) return cors(new Response(JSON.stringify({ error: 'missing reservation_id or action' }), { status: 400 }));
    if (!['checkin','checkout'].includes(action)) return cors(new Response(JSON.stringify({ error: 'invalid action' }), { status: 400 }));

    if (action === 'checkin') {
      // set reservation status and set room occupied
      const updates: any = { status: 'checked_in', checked_in_at: new Date().toISOString() };
      if (room_id) updates.room_id = room_id;
      const { error: rErr } = await client.from('reservations').update(updates).eq('id', reservation_id);
      if (rErr) return cors(new Response(JSON.stringify({ ok: false, error: rErr.message }), { status: 500 }));
      if (room_id) {
        const { error: roomErr } = await client.from('rooms').update({ status: 'occupied' }).eq('id', room_id);
        if (roomErr) return cors(new Response(JSON.stringify({ ok: false, error: roomErr.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, action: 'checked_in' }), { status: 200 }));
    }

    if (action === 'checkout') {
      // mark reservation checked_out and free room
      const { data: resRow, error: rErr } = await client.from('reservations').select('*').eq('id', reservation_id).maybeSingle();
      if (rErr) return cors(new Response(JSON.stringify({ ok: false, error: rErr.message }), { status: 500 }));
      const roomId = room_id || resRow?.room_id || null;
      const { error: uErr } = await client.from('reservations').update({ status: 'checked_out', checked_out_at: new Date().toISOString() }).eq('id', reservation_id);
      if (uErr) return cors(new Response(JSON.stringify({ ok: false, error: uErr.message }), { status: 500 }));
      if (roomId) {
        const { error: roomErr } = await client.from('rooms').update({ status: 'available' }).eq('id', roomId);
        if (roomErr) return cors(new Response(JSON.stringify({ ok: false, error: roomErr.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, action: 'checked_out' }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'unhandled' }), { status: 500 }));
  } catch (e:any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
