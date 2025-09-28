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

// This function attempts to validate the caller is an admin and then explain the deployment
// requirements to enable RLS. Running arbitrary DDL (ALTER TABLE / CREATE POLICY) against
// Supabase/Postgres is not exposed via the standard PostgREST endpoints. The usual ways to
// apply this SQL are:
// 1) Run the SQL from the CLI / psql (recommended by the project). See instructions below.
// 2) Have the project owner create a Postgres function that executes the SQL and call it via
//    RPC from a privileged key.

const SQL_SCRIPT = `DO $$
BEGIN
  BEGIN
    ALTER TABLE public.home_room_cards ENABLE ROW LEVEL SECURITY;
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;

  BEGIN
    CREATE POLICY allow_authenticated_insert ON public.home_room_cards
      FOR INSERT
      USING (auth.uid() IS NOT NULL)
      WITH CHECK (auth.uid() IS NOT NULL);
  EXCEPTION WHEN duplicate_object THEN
    -- policy already exists
  WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;

  BEGIN
    CREATE POLICY allow_authenticated_update ON public.home_room_cards
      FOR UPDATE
      USING (auth.uid() IS NOT NULL);
  EXCEPTION WHEN duplicate_object THEN
    -- policy already exists
  WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;

  BEGIN
    CREATE POLICY allow_authenticated_delete ON public.home_room_cards
      FOR DELETE
      USING (auth.uid() IS NOT NULL);
  EXCEPTION WHEN duplicate_object THEN
    -- policy already exists
  WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;
END$$;`;

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== "POST") return cors(new Response(JSON.stringify({ error: "Use POST" }), { status: 405 }));

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
  const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SERVICE_KEY') || Deno.env.get('SERVICE_ROLE') || '';

  if (!SUPABASE_URL || !SERVICE_ROLE) return cors(new Response(JSON.stringify({ error: 'Server misconfigured: missing SUPABASE_URL or SERVICE_ROLE env var' }), { status: 500 }));

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return cors(new Response(JSON.stringify({ error: 'Missing Authorization header' }), { status: 401 }));

  try {
    // Validate the caller (re-use Supabase Auth endpoint to get user info).
    const userResp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const userText = await userResp.text().catch(() => '');
    let userJson: any = null;
    try { userJson = userText ? JSON.parse(userText) : null; } catch {}
    const role = (userJson?.app_metadata && userJson.app_metadata.role) || null;
    if (!userResp.ok) return cors(new Response(JSON.stringify({ error: 'Invalid user token', body: userText }), { status: 401 }));
    if (role !== 'admin') return cors(new Response(JSON.stringify({ error: 'Forbidden: requires admin role' }), { status: 403 }));

    // NOTE: Executing DDL (ALTER TABLE / CREATE POLICY) is not supported via PostgREST table endpoints.
    // To keep this repository secure and respect ACL, we do not attempt to run DDL from this Edge Function.
    // Instead return a clear, actionable response the deployer/owner can follow to apply the SQL.

    const cliCommands = [
      "# Using supabase CLI (recommended):",
      "supabase db query --file scripts/enable-room-rls.sql",
      "",
      "# Or using psql if you have connection string:",
      "psql <your-db-connection-string> -f scripts/enable-room-rls.sql",
    ].join('\n');

    return cors(new Response(JSON.stringify({
      ok: false,
      message: 'Applying RLS requires running DDL (ALTER TABLE / CREATE POLICY). This project does not allow executing arbitrary DDL from Edge Functions via PostgREST. Please run the SQL with the supabase CLI or psql as the project owner or have the owner deploy an admin-only DB function you can call.',
      instructions: {
        cli: cliCommands,
        sql: SQL_SCRIPT,
        note: 'If you are unable to run the CLI yourself, ask the project owner (the one who created the Supabase project) to run the command or deploy a privileged DB function that executes this script. This is an intentional ACL restriction to keep the database secure.'
      }
    }), { status: 501, headers: { 'Content-Type': 'application/json' } }));

  } catch (err: any) {
    return cors(new Response(JSON.stringify({ error: err?.message || String(err) }), { status: 500 }));
  }
});
