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
    const email = url.searchParams.get("email");
    const search = url.searchParams.get("search");

    if (req.method === "GET") {
      let query: any = client.from("customers").select("*");

      if (id) {
        const { data, error } = await query.eq("id", id).maybeSingle();
        if (error && error.code !== "PGRST116") {
          return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        }
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }

      if (hotelId) query = query.eq("hotel_id", hotelId);
      if (email) query = query.eq("email", email);
      if (search && search.trim()) {
        const sanitized = search.trim().replace(/%/g, "");
        query = query.or(`full_name.ilike.%${sanitized}%,email.ilike.%${sanitized}%`);
      }

      const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === "POST") {
      const hotelIdBody = typeof body.hotel_id === "string" ? body.hotel_id : hotelId;
      const emailBody = typeof body.email === "string" ? body.email.trim() : email;
      if (!hotelIdBody || !emailBody) {
        return cors(new Response(JSON.stringify({ error: "hotel_id_and_email_required" }), { status: 400 }));
      }

      const { data: existing, error: existingErr } = await client
        .from("customers")
        .select("*")
        .eq("hotel_id", hotelIdBody)
        .eq("email", emailBody)
        .maybeSingle();
      if (existingErr && existingErr.code !== "PGRST116") {
        return cors(new Response(JSON.stringify({ error: existingErr.message }), { status: 500 }));
      }

      const buildUpdate = () => {
        const update: Record<string, any> = {};
        if (body.full_name !== undefined) {
          update.full_name =
            typeof body.full_name === "string" && body.full_name.trim() ? body.full_name.trim() : null;
        }
        if (body.phone !== undefined) {
          update.phone =
            typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
        }
        if (body.user_id !== undefined) {
          update.user_id = typeof body.user_id === "string" && body.user_id ? body.user_id : null;
        }
        return update;
      };

      if (existing) {
        const update = buildUpdate();
        if (Object.keys(update).length === 0) {
          return cors(new Response(JSON.stringify({ ok: true, data: existing }), { status: 200 }));
        }
        const { data, error } = await client
          .from("customers")
          .update(update)
          .eq("id", existing.id)
          .select()
          .maybeSingle();
        if (error) {
          return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        }
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }

      const payload: Record<string, any> = {
        hotel_id: hotelIdBody,
        email: emailBody,
      };
      const update = buildUpdate();
      Object.assign(payload, update);

      const { data, error } = await client.from("customers").insert(payload).select().single();
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === "PUT") {
      const customerId = typeof body.id === "string" ? body.id : id;
      if (!customerId) {
        return cors(new Response(JSON.stringify({ error: "missing_id" }), { status: 400 }));
      }
      const update: Record<string, any> = {};
      if (body.full_name !== undefined) {
        update.full_name =
          typeof body.full_name === "string" && body.full_name.trim() ? body.full_name.trim() : null;
      }
      if (body.email !== undefined) {
        if (typeof body.email !== "string" || !body.email.trim()) {
          return cors(new Response(JSON.stringify({ error: "invalid_email" }), { status: 400 }));
        }
        update.email = body.email.trim();
      }
      if (body.phone !== undefined) {
        update.phone =
          typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
      }
      if (body.user_id !== undefined) {
        update.user_id = typeof body.user_id === "string" && body.user_id ? body.user_id : null;
      }

      if (Object.keys(update).length === 0) {
        return cors(new Response(JSON.stringify({ error: "no_fields_to_update" }), { status: 400 }));
      }

      const { data, error } = await client
        .from("customers")
        .update(update)
        .eq("id", customerId)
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
      const { error } = await client.from("customers").delete().eq("id", delId);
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
