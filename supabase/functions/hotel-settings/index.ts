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
    const hotelIdFromQuery = url.searchParams.get("hotel_id");

    if (req.method === "GET") {
      if (!hotelIdFromQuery) {
        return cors(new Response(JSON.stringify({ error: "hotel_id_required" }), { status: 400 }));
      }
      const { data, error } = await client
        .from("hotel_settings")
        .select("*")
        .eq("hotel_id", hotelIdFromQuery)
        .maybeSingle();
      if (error && error.code !== "PGRST116") {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));
    const hotelId = typeof body.hotel_id === "string" && body.hotel_id ? body.hotel_id : hotelIdFromQuery;
    if (!hotelId) {
      return cors(new Response(JSON.stringify({ error: "hotel_id_required" }), { status: 400 }));
    }

    if (req.method === "POST" || req.method === "PUT") {
      const payload: Record<string, any> = { hotel_id: hotelId };

      const assignString = (key: string) => {
        if (body[key] === undefined) return;
        if (typeof body[key] === "string" && body[key].trim()) {
          payload[key] = body[key].trim();
        } else {
          payload[key] = null;
        }
      };

      assignString("logo_url");
      assignString("favicon_url");
      assignString("primary_color");
      assignString("secondary_color");
      assignString("contact_email");
      assignString("contact_phone");
      assignString("address");
      assignString("city");
      assignString("state");
      assignString("country");

      if (body.is_public !== undefined) payload.is_public = Boolean(body.is_public);

      const { data, error } = await client
        .from("hotel_settings")
        .upsert(payload, { onConflict: "hotel_id" })
        .select();
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      const row = Array.isArray(data) ? data[0] : data;
      return cors(new Response(JSON.stringify({ ok: true, data: row }), { status: 200 }));
    }

    if (req.method === "DELETE") {
      const { error } = await client.from("hotel_settings").delete().eq("hotel_id", hotelId);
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
