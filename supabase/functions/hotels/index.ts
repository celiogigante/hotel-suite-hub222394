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
    const slug = url.searchParams.get("slug");
    const domain = url.searchParams.get("domain");
    const isActive = url.searchParams.get("is_active");

    if (req.method === "GET") {
      let query: any = client.from("hotels").select("*");

      if (id) {
        const { data, error } = await query.eq("id", id).maybeSingle();
        if (error && error.code !== "PGRST116") {
          return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        }
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }

      if (slug) query = query.eq("slug", slug.toLowerCase());
      if (domain) query = query.eq("domain", domain.trim());
      if (isActive !== null) {
        if (["true", "false", "1", "0"].includes(isActive)) {
          query = query.eq("is_active", isActive === "true" || isActive === "1");
        }
      }

      const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === "POST") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const slugRaw = typeof body.slug === "string" ? body.slug.trim() : "";
      if (!name || !slugRaw) {
        return cors(
          new Response(JSON.stringify({ error: "name_and_slug_required" }), { status: 400 }),
        );
      }
      const slugValue = slugRaw.toLowerCase();
      const domainRaw = typeof body.domain === "string" ? body.domain.trim() : null;

      const { data: slugExists, error: slugErr } = await client
        .from("hotels")
        .select("id")
        .eq("slug", slugValue)
        .maybeSingle();
      if (slugErr && slugErr.code !== "PGRST116") {
        return cors(new Response(JSON.stringify({ error: slugErr.message }), { status: 500 }));
      }
      if (slugExists) {
        return cors(new Response(JSON.stringify({ error: "slug_already_in_use" }), { status: 409 }));
      }

      if (domainRaw) {
        const { data: domainExists, error: domainErr } = await client
          .from("hotels")
          .select("id")
          .eq("domain", domainRaw)
          .maybeSingle();
        if (domainErr && domainErr.code !== "PGRST116") {
          return cors(new Response(JSON.stringify({ error: domainErr.message }), { status: 500 }));
        }
        if (domainExists) {
          return cors(new Response(JSON.stringify({ error: "domain_already_in_use" }), { status: 409 }));
        }
      }

      const payload: any = {
        name,
        slug: slugValue,
        domain: domainRaw || null,
        is_active: body.is_active === undefined ? true : Boolean(body.is_active),
      };

      const { data, error } = await client.from("hotels").insert(payload).select().single();
      if (error) {
        return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      }
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === "PUT") {
      const hotelId = typeof body.id === "string" ? body.id : id;
      if (!hotelId) {
        return cors(new Response(JSON.stringify({ error: "missing_id" }), { status: 400 }));
      }

      const update: Record<string, any> = {};
      if (typeof body.name === "string") update.name = body.name.trim();
      if (body.slug !== undefined) {
        if (typeof body.slug !== "string" || !body.slug.trim()) {
          return cors(new Response(JSON.stringify({ error: "invalid_slug" }), { status: 400 }));
        }
        const newSlug = body.slug.trim().toLowerCase();
        const { data: slugExists, error: slugErr } = await client
          .from("hotels")
          .select("id")
          .eq("slug", newSlug)
          .neq("id", hotelId)
          .maybeSingle();
        if (slugErr && slugErr.code !== "PGRST116") {
          return cors(new Response(JSON.stringify({ error: slugErr.message }), { status: 500 }));
        }
        if (slugExists) {
          return cors(new Response(JSON.stringify({ error: "slug_already_in_use" }), { status: 409 }));
        }
        update.slug = newSlug;
      }
      if (body.domain !== undefined) {
        const domainValue =
          typeof body.domain === "string" && body.domain.trim() ? body.domain.trim() : null;
        if (domainValue) {
          const { data: domainExists, error: domainErr } = await client
            .from("hotels")
            .select("id")
            .eq("domain", domainValue)
            .neq("id", hotelId)
            .maybeSingle();
          if (domainErr && domainErr.code !== "PGRST116") {
            return cors(new Response(JSON.stringify({ error: domainErr.message }), { status: 500 }));
          }
          if (domainExists) {
            return cors(new Response(JSON.stringify({ error: "domain_already_in_use" }), { status: 409 }));
          }
          update.domain = domainValue;
        } else {
          update.domain = null;
        }
      }
      if (body.is_active !== undefined) update.is_active = Boolean(body.is_active);

      if (Object.keys(update).length === 0) {
        return cors(new Response(JSON.stringify({ error: "no_fields_to_update" }), { status: 400 }));
      }

      const { data, error } = await client
        .from("hotels")
        .update(update)
        .eq("id", hotelId)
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
      const { error } = await client.from("hotels").delete().eq("id", delId);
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
