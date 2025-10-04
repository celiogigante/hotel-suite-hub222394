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
      // Validate reservation and window (only on or after check_in)
      const { data: resRow, error: qErr } = await client
        .from('reservations')
        .select('status, room_id, check_in')
        .eq('id', reservation_id)
        .maybeSingle();
      if (qErr) return cors(new Response(JSON.stringify({ ok: false, error: qErr.message }), { status: 500 }));
      if (!resRow) return cors(new Response(JSON.stringify({ ok: false, error: 'reservation_not_found' }), { status: 404 }));

      if (resRow.status !== 'pending') {
        return cors(new Response(JSON.stringify({ ok: false, error: 'invalid_status' }), { status: 400 }));
      }
      const today = new Date().toISOString().slice(0,10);
      if ((resRow.check_in || '') > today) {
        return cors(new Response(JSON.stringify({ ok: false, error: 'outside_checkin_window' }), { status: 400 }));
      }
      const effectiveRoomId = room_id || resRow.room_id;
      if (!effectiveRoomId) {
        return cors(new Response(JSON.stringify({ ok: false, error: 'room_id required for check-in' }), { status: 400 }));
      }

      const updates: any = { status: 'confirmed', room_id: effectiveRoomId };
      const { error: rErr } = await client.from('reservations').update(updates).eq('id', reservation_id);
      if (rErr) return cors(new Response(JSON.stringify({ ok: false, error: rErr.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, action: 'checked_in' }), { status: 200 }));
    }

    if (action === 'checkout') {
      // Validate that guest is checked-in and allow only on or after check_out
      const { data: resRow, error: rErr } = await client
        .from('reservations')
        .select('status, room_id, check_out')
        .eq('id', reservation_id)
        .maybeSingle();
      if (rErr) return cors(new Response(JSON.stringify({ ok: false, error: rErr.message }), { status: 500 }));
      if (!resRow) return cors(new Response(JSON.stringify({ ok: false, error: 'reservation_not_found' }), { status: 404 }));
      if (resRow.status !== 'confirmed' && resRow.status !== 'paid') {
        return cors(new Response(JSON.stringify({ ok: false, error: 'must be checked in first' }), { status: 400 }));
      }
      const today = new Date().toISOString().slice(0,10);
      if ((resRow.check_out || '') > today) {
        return cors(new Response(JSON.stringify({ ok: false, error: 'outside_checkout_window' }), { status: 400 }));
      }
      const { error: uErr } = await client.from('reservations').update({ status: 'paid' }).eq('id', reservation_id);
      if (uErr) return cors(new Response(JSON.stringify({ ok: false, error: uErr.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, action: 'checked_out' }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'unhandled' }), { status: 500 }));
  } catch (e:any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
