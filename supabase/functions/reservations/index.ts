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
        const { data, error } = await client
          .from('reservations')
          .select('*, customers:customer_id(full_name,email), rooms(number)')
          .eq('id', id)
          .maybeSingle();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q:any = client
        .from('reservations')
        .select('*, customers:customer_id(full_name,email), rooms(number)');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(200);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      // Upsert customer by email within hotel
      let customerId = body.customer_id || null;
      if (!customerId) {
        const email = body.customer_email || null;
        if (!email) return cors(new Response(JSON.stringify({ error: 'customer_email or customer_id required' }), { status: 400 }));
        let existing = await client.from('customers').select('id').eq('hotel_id', body.hotel_id).eq('email', email).maybeSingle();
        if (existing.error && existing.error.code !== 'PGRST116') {
          return cors(new Response(JSON.stringify({ ok: false, error: existing.error.message }), { status: 500 }));
        }
        if (!existing.data) {
          const ins = await client.from('customers').insert({ hotel_id: body.hotel_id, email, full_name: body.customer_name || null, phone: body.customer_phone || null }).select('id').single();
          if (ins.error) return cors(new Response(JSON.stringify({ ok: false, error: ins.error.message }), { status: 500 }));
          customerId = ins.data.id;
        } else {
          customerId = existing.data.id;
        }
      }

      const payload: any = {
        hotel_id: body.hotel_id,
        customer_id: customerId,
        check_in: body.check_in,
        check_out: body.check_out,
        guests: body.guests || 1,
        total_amount: body.total ?? body.total_amount ?? 0,
        currency: body.currency || 'BRL',
        status: (body.status && ['pending','confirmed','cancelled','paid','refunded'].includes(body.status)) ? body.status : 'pending',
        notes: body.notes || null,
        room_id: body.room_id || null,
      };
      const reservationItems = Array.isArray(body.items) ? body.items : [];
      const { data: reservation, error } = await client
        .from('reservations')
        .insert(payload)
        .select('*, customers:customer_id(full_name,email)')
        .single();
      if (error || !reservation) return cors(new Response(JSON.stringify({ ok: false, error: error?.message || 'failed_to_create_reservation' }), { status: 500 }));

      if (reservationItems.length > 0) {
        const formattedItems = reservationItems
          .map((item: any) => ({
            reservation_id: reservation.id,
            day: item?.day || null,
            nightly_rate: item?.nightly_rate ?? null,
            room_type_id: item?.room_type_id || body.room_type_id || null,
          }))
          .filter((i: any) => i.day && i.nightly_rate !== null && i.room_type_id);

        if (formattedItems.length !== reservationItems.length) {
          await client.from('reservations').delete().eq('id', reservation.id);
          return cors(new Response(JSON.stringify({ ok: false, error: 'invalid_reservation_items' }), { status: 400 }));
        }

        const { error: itemsError } = await client.from('reservation_items').insert(formattedItems);
        if (itemsError) {
          await client.from('reservations').delete().eq('id', reservation.id);
          return cors(new Response(JSON.stringify({ ok: false, error: itemsError.message }), { status: 500 }));
        }
      }

      return cors(new Response(JSON.stringify({ ok: true, data: reservation }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const idv = body.id;
      const update: any = {};
      if (body.status !== undefined) update.status = body.status;
      if (body.check_in !== undefined) update.check_in = body.check_in;
      if (body.check_out !== undefined) update.check_out = body.check_out;
      if (body.guests !== undefined) update.guests = body.guests;
      if (body.total !== undefined || body.total_amount !== undefined) update.total_amount = body.total ?? body.total_amount;
      if (body.notes !== undefined) update.notes = body.notes;
      if (body.room_id !== undefined) update.room_id = body.room_id;
      const { data, error } = await client
        .from('reservations')
        .update(update)
        .eq('id', idv)
        .select('*, customers:customer_id(full_name,email)')
        .maybeSingle();
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('reservations').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
