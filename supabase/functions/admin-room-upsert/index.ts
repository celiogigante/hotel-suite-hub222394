// Deno Deploy (Supabase Edge Function): /admin-room-upsert
// Accepts POST with JSON body representing a single row (or array of rows) to upsert into public.home_room_cards.
// Requires Authorization: Bearer <user_jwt> header to identify the caller. The function will verify the user's role
// by calling /auth/v1/user with the provided token and allow the operation only for admin users (app_metadata.role === 'admin')
// or for specific ADMIN_UIDS configured in env. The function performs the actual upsert using the project's service_role key.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

async function readJson<T = any>(req: Request): Promise<T | null> {
  try {
    const text = await req.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== "POST") return cors(new Response(JSON.stringify({ error: "Use POST" }), { status: 405 }));

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
  // Support multiple possible secret names (some dashboards disallow creating vars starting with SUPABASE_)
  const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SERVICE_KEY') || Deno.env.get('SERVICE_ROLE') || '';
  const ADMIN_UIDS = (Deno.env.get('ADMIN_UIDS') || '').split(',').map(s => s.trim()).filter(Boolean);

  if (!SUPABASE_URL || !SERVICE_ROLE) return cors(new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500 }));

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return cors(new Response(JSON.stringify({ error: 'Missing Authorization header' }), { status: 401 }));

  // Validate the caller by asking Supabase Auth for the user info
  try {
    const userResp = await fetch(`${SUPABASE_URL.replace('.supabase.co','') ? SUPABASE_URL : SUPABASE_URL}/auth/v1/user`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    // Read body once and attempt to parse safely to avoid 'body stream already read' errors
    const userRespText = await userResp.text().catch(() => '');
    let userJson: any = null;
    try { userJson = userRespText ? JSON.parse(userRespText) : null; } catch {}
    const userId = (userJson?.id) || null;
    const role = (userJson?.app_metadata && userJson.app_metadata.role) || null;

    if (!userResp.ok) {
      return cors(new Response(JSON.stringify({ error: 'Invalid user token', body: userRespText }), { status: 401 }));
    }

    const isAdmin = role === 'admin' || (userId && ADMIN_UIDS.includes(userId));
    if (!isAdmin) return cors(new Response(JSON.stringify({ error: 'Forbidden: requires admin role' }), { status: 403 }));

    const body = await readJson<any>(req);
    if (!body) return cors(new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400 }));

    // Perform upsert using PostgREST and service_role key
    const rows = Array.isArray(body) ? body : [body];

    const endpoint = `${SUPABASE_URL}/rest/v1/home_room_cards`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'apikey': SERVICE_ROLE,
        'Authorization': `Bearer ${SERVICE_ROLE}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates'
      },
      body: JSON.stringify(rows),
    });

    const j = await resp.text();
    const contentType = resp.headers.get('content-type') || '';
    if (!resp.ok) {
      return cors(new Response(JSON.stringify({ error: 'Upsert failed', status: resp.status, body: j }), { status: 502 }));
    }

    // Return parsed JSON if possible
    if (contentType.includes('application/json')) {
      return cors(new Response(j, { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));

  } catch (err: any) {
    return cors(new Response(JSON.stringify({ error: err.message }), { status: 500 }));
  }
});
