import { serve } from "https://deno.land/std@0.199.0/http/server.ts";

function cors(req: Request, res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  const requestedHeaders = req.headers.get("access-control-request-headers");
  const defaultHeaders = new Set(["authorization", "x-client-info", "apikey", "content-type", "fs_namespace"]);
  const headerValue = (requestedHeaders || "")
    .split(",")
    .map((hName) => hName.trim())
    .filter(Boolean)
    .reduce((set, hName) => (set.add(hName.toLowerCase()), set), defaultHeaders);
  h.set("Access-Control-Allow-Headers", Array.from(headerValue).join(","));
  return new Response(res.body, { status: res.status, headers: h });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(req, new Response(null, { status: 204 }));
  try {
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || '';
    if (!SERVICE_KEY || !SUPABASE_URL) return cors(req, new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));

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
        if (error) return cors(req, new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(req, new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q:any = client
        .from('reservations')
        .select('*, customers:customer_id(full_name,email), rooms(number)');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(200);
      if (error) return cors(req, new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(req, new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    // Helper: validate date string (YYYY-MM-DD)
    const isValidDate = (s:any) => {
      if (!s || typeof s !== 'string') return false;
      const d = new Date(s);
      if (Number.isNaN(d.getTime())) return false;
      // optional: ensure input looks like YYYY-MM-DD
      return /^\d{4}-\d{2}-\d{2}$/.test(s) || !isNaN(Date.parse(s));
    };

    if (req.method === 'POST') {
      // Basic required fields validation to avoid DB check violations
      const hotelId = body.hotel_id || body.hotelId || null;
      if (!hotelId) return cors(req, new Response(JSON.stringify({ ok: false, error: 'hotel_id is required' }), { status: 400 }));

      const checkIn = body.check_in || body.checkIn || null;
      const checkOut = body.check_out || body.checkOut || null;
      if (!checkIn || !checkOut) return cors(req, new Response(JSON.stringify({ ok: false, error: 'check_in and check_out are required' }), { status: 400 }));
      if (!isValidDate(checkIn) || !isValidDate(checkOut)) return cors(req, new Response(JSON.stringify({ ok: false, error: 'invalid check_in or check_out format; expected YYYY-MM-DD' }), { status: 400 }));

      const dIn = new Date(checkIn);
      const dOut = new Date(checkOut);
      // DB constraint requires check_out > check_in (strictly later)
      if (dOut.getTime() <= dIn.getTime()) return cors(req, new Response(JSON.stringify({ ok: false, error: 'check_out must be after check_in' }), { status: 400 }));

      const guests = typeof body.guests === 'number' ? body.guests : (parseInt(body.guests || '1', 10) || 1);
      if (!Number.isFinite(guests) || guests < 1) return cors(req, new Response(JSON.stringify({ ok: false, error: 'guests must be >= 1' }), { status: 400 }));

      const totalVal = body.total ?? body.total_amount ?? body.totalAmount ?? 0;
      const totalNum = typeof totalVal === 'number' ? totalVal : parseFloat(String(totalVal || '0'));
      if (!Number.isFinite(totalNum) || totalNum < 0) return cors(req, new Response(JSON.stringify({ ok: false, error: 'total must be a non-negative number' }), { status: 400 }));

      // Upsert customer by email within hotel
      let customerId = body.customer_id || body.customerId || null;
      if (!customerId) {
        const email = body.customer_email || body.customerEmail || null;
        if (!email) return cors(req, new Response(JSON.stringify({ ok: false, error: 'customer_email or customer_id required' }), { status: 400 }));
        let existing = await client.from('customers').select('id').eq('hotel_id', hotelId).eq('email', email).maybeSingle();
        if (existing.error && existing.error.code !== 'PGRST116') {
          return cors(req, new Response(JSON.stringify({ ok: false, error: existing.error.message }), { status: 500 }));
        }
        if (!existing.data) {
          const ins = await client.from('customers').insert({ hotel_id: hotelId, email, full_name: body.customer_name || body.customerName || null, phone: body.customer_phone || body.customerPhone || null }).select('id').single();
          if (ins.error) return cors(req, new Response(JSON.stringify({ ok: false, error: ins.error.message }), { status: 500 }));
          customerId = ins.data.id;
        } else {
          customerId = existing.data.id;
        }
      }

      // Normalize status to allowed enum values (safe default 'pending')
      const allowed = new Set(['pending','confirmed','cancelled','paid','refunded']);
      const rawStatus = typeof body.status === 'string' ? body.status.toLowerCase() : '';
      const status = allowed.has(rawStatus) ? rawStatus : 'pending';

      // Ensure reservation_code exists (some DB schemas add CHECKs requiring it)
      const genCode = () => `R-${new Date().toISOString().slice(0,10)}-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
      const reservationCode = body.reservation_code || body.reservationCode || genCode();

      const payload: any = {
        hotel_id: hotelId,
        customer_id: customerId,
        reservation_code: reservationCode,
        check_in: checkIn,
        check_out: checkOut,
        guests: guests,
        total_amount: Number(totalNum) || 0,
        currency: body.currency || 'BRL',
        status,
        notes: body.notes || null,
        room_id: body.room_id || null,
      };

      const reservationItems = Array.isArray(body.items) ? body.items : [];
      const { data: reservation, error } = await client
        .from('reservations')
        .insert(payload)
        .select('*, customers:customer_id(full_name,email)')
        .single();
      if (error || !reservation) return cors(req, new Response(JSON.stringify({ ok: false, error: error?.message || 'failed_to_create_reservation' }), { status: 500 }));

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
          return cors(req, new Response(JSON.stringify({ ok: false, error: 'invalid_reservation_items' }), { status: 400 }));
        }

        const { error: itemsError } = await client.from('reservation_items').insert(formattedItems);
        if (itemsError) {
          await client.from('reservations').delete().eq('id', reservation.id);
          return cors(req, new Response(JSON.stringify({ ok: false, error: itemsError.message }), { status: 500 }));
        }
      }

      return cors(req, new Response(JSON.stringify({ ok: true, data: reservation }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(req, new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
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
      if (error) return cors(req, new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(req, new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(req, new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('reservations').delete().eq('id', delId);
      if (error) return cors(req, new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 }));
      return cors(req, new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(req, new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    // Return the raw DB error message but in a JSON wrapper so frontend can parse easily
    return cors(req, new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
