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
    const providerFromQuery = url.searchParams.get("provider");

    if (req.method === "GET") {
      if (!hotelIdFromQuery) {
        return cors(new Response(JSON.stringify({ error: "hotel_id_required" }), { status: 400 }));
      }
      let query: any = client.from("integration_settings").select("*").eq("hotel_id", hotelIdFromQuery);
      if (providerFromQuery) query = query.eq("provider", providerFromQuery);
      const { data, error } = await query.order("created_at", { ascending: false });
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));
    const hotelId = typeof body.hotel_id === "string" && body.hotel_id ? body.hotel_id : hotelIdFromQuery;
    if (!hotelId) {
      return cors(new Response(JSON.stringify({ error: "hotel_id_required" }), { status: 400 }));
    }

    const parseConfig = (value: unknown) => {
      if (value === null || value === undefined) return {};
      if (typeof value === "object") return value;
      if (typeof value === "string" && value.trim()) {
        try {
          const parsed = JSON.parse(value);
          return typeof parsed === "object" && parsed !== null ? parsed : {};
        } catch {
          return {};
        }
      }
      return {};
    };

    if (req.method === "POST" || req.method === "PUT") {
      const provider =
        typeof body.provider === "string" && body.provider.trim() ? body.provider.trim() : providerFromQuery;
      if (!provider) {
        return cors(new Response(JSON.stringify({ error: "provider_required" }), { status: 400 }));
      }

      const payload: Record<string, any> = {
        hotel_id: hotelId,
        provider,
        is_enabled: body.is_enabled === undefined ? false : Boolean(body.is_enabled),
        secret_ref:
          typeof body.secret_ref === "string" && body.secret_ref.trim() ? body.secret_ref.trim() : null,
        config: parseConfig(body.config),
      };

      const { data, error } = await client
        .from("integration_settings")
        .upsert(payload, { onConflict: "hotel_id,provider" })
        .select();
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      const row = Array.isArray(data) ? data[0] : data;
      return cors(new Response(JSON.stringify({ ok: true, data: row }), { status: 200 }));
    }

    if (req.method === "DELETE") {
      const id = typeof body.id === "string" ? body.id : url.searchParams.get("id");
      const provider =
        typeof body.provider === "string" && body.provider.trim() ? body.provider.trim() : providerFromQuery;

      if (id) {
        const { error } = await client.from("integration_settings").delete().eq("id", id);
        if (error) {
          return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        }
        return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
      }

      if (!provider) {
        return cors(new Response(JSON.stringify({ error: "id_or_provider_required" }), { status: 400 }));
      }

      const { error } = await client
        .from("integration_settings")
        .delete()
        .eq("hotel_id", hotelId)
        .eq("provider", provider);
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
