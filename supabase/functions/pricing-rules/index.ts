import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const headers = new Headers(res.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  headers.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));

  try {
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
    if (!SERVICE_KEY || !SUPABASE_URL) {
      return cors(
        new Response(JSON.stringify({ error: "SERVICE_KEY_OR_URL_MISSING" }), { status: 500 }),
      );
    }

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4?dts");
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const hotelId = url.searchParams.get("hotel_id");
    const roomTypeId = url.searchParams.get("room_type_id");
    const activeOnly = url.searchParams.get("active_only");
    const startsAfter = url.searchParams.get("starts_after");
    const endsBefore = url.searchParams.get("ends_before");

    if (req.method === "GET") {
      let query: any = client.from("pricing_rules").select("*");

      if (id) {
        const { data, error } = await query.eq("id", id).maybeSingle();
        if (error && error.code !== "PGRST116") {
          return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        }
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }

      if (hotelId) query = query.eq("hotel_id", hotelId);
      if (roomTypeId) query = query.eq("room_type_id", roomTypeId);
      if (activeOnly && ["true", "1"].includes(activeOnly)) query = query.eq("is_active", true);
      if (startsAfter) query = query.gte("date_end", startsAfter);
      if (endsBefore) query = query.lte("date_start", endsBefore);

      const { data, error } = await query.order("date_start", { ascending: true }).limit(200);
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    const parseDays = (value: unknown) => {
      if (!Array.isArray(value)) return [1, 2, 3, 4, 5, 6, 7];
      const parsed = value
        .map((v) => Number(v))
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 7)
        .map((n) => (n === 0 ? 7 : n));
      return parsed.length ? Array.from(new Set(parsed)) : [1, 2, 3, 4, 5, 6, 7];
    };

    if (req.method === "POST") {
      const hotelIdBody = typeof body.hotel_id === "string" ? body.hotel_id : hotelId;
      if (!hotelIdBody) {
        return cors(new Response(JSON.stringify({ error: "hotel_id_required" }), { status: 400 }));
      }

      const dateStart = typeof body.date_start === "string" ? body.date_start : null;
      const dateEnd = typeof body.date_end === "string" ? body.date_end : null;
      if (!dateStart || !dateEnd) {
        return cors(new Response(JSON.stringify({ error: "date_start_and_date_end_required" }), { status: 400 }));
      }
      if (dateEnd < dateStart) {
        return cors(new Response(JSON.stringify({ error: "date_end_must_be_after_start" }), { status: 400 }));
      }

      const price = Number(body.price ?? body.amount ?? 0);
      if (!Number.isFinite(price) || price < 0) {
        return cors(new Response(JSON.stringify({ error: "invalid_price" }), { status: 400 }));
      }

      const minNights = body.min_nights !== undefined ? Number(body.min_nights) : 1;
      if (!Number.isFinite(minNights) || minNights <= 0) {
        return cors(new Response(JSON.stringify({ error: "invalid_min_nights" }), { status: 400 }));
      }

      const payload: Record<string, any> = {
        hotel_id: hotelIdBody,
        room_type_id: typeof body.room_type_id === "string" ? body.room_type_id : roomTypeId,
        date_start: dateStart,
        date_end: dateEnd,
        price,
        min_nights: minNights,
        is_active: body.is_active === undefined ? true : Boolean(body.is_active),
        days_of_week: parseDays(body.days_of_week),
      };

      const { data, error } = await client.from("pricing_rules").insert(payload).select().single();
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === "PUT") {
      const ruleId = typeof body.id === "string" ? body.id : id;
      if (!ruleId) {
        return cors(new Response(JSON.stringify({ error: "missing_id" }), { status: 400 }));
      }

      const update: Record<string, any> = {};
      if (body.hotel_id !== undefined) update.hotel_id = body.hotel_id;
      if (body.room_type_id !== undefined) update.room_type_id = body.room_type_id || null;
      if (body.date_start !== undefined) {
        if (typeof body.date_start !== "string" || !body.date_start) {
          return cors(new Response(JSON.stringify({ error: "invalid_date_start" }), { status: 400 }));
        }
        update.date_start = body.date_start;
      }
      if (body.date_end !== undefined) {
        if (typeof body.date_end !== "string" || !body.date_end) {
          return cors(new Response(JSON.stringify({ error: "invalid_date_end" }), { status: 400 }));
        }
        update.date_end = body.date_end;
      }
      if (body.price !== undefined) {
        const priceValue = Number(body.price);
        if (!Number.isFinite(priceValue) || priceValue < 0) {
          return cors(new Response(JSON.stringify({ error: "invalid_price" }), { status: 400 }));
        }
        update.price = priceValue;
      }
      if (body.min_nights !== undefined) {
        const minValue = Number(body.min_nights);
        if (!Number.isFinite(minValue) || minValue <= 0) {
          return cors(new Response(JSON.stringify({ error: "invalid_min_nights" }), { status: 400 }));
        }
        update.min_nights = minValue;
      }
      if (body.days_of_week !== undefined) {
        update.days_of_week = parseDays(body.days_of_week);
      }
      if (body.is_active !== undefined) update.is_active = Boolean(body.is_active);

      if (Object.keys(update).length === 0) {
        return cors(new Response(JSON.stringify({ error: "no_fields_to_update" }), { status: 400 }));
      }

      const { data, error } = await client
        .from("pricing_rules")
        .update(update)
        .eq("id", ruleId)
        .select()
        .maybeSingle();
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === "DELETE") {
      const delId = id || (typeof body.id === "string" ? body.id : null);
      if (!delId) {
        return cors(new Response(JSON.stringify({ error: "missing_id" }), { status: 400 }));
      }
      const { error } = await client.from("pricing_rules").delete().eq("id", delId);
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405 }));
  } catch (error: any) {
    return cors(new Response(JSON.stringify({ error: String(error?.message || error) }), { status: 500 }));
  }
});
