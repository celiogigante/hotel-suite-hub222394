// Deno Deploy (Supabase Edge Function): /imagekit-auth
// Gera assinatura para upload no ImageKit via autenticação baseada em token.
// Requer variável IMAGEKIT_PRIVATE_KEY. verify_jwt=false no supabase.toml.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

async function hmacSha1Hex(key: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: { name: "SHA-1" } },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(data));
  const bytes = new Uint8Array(sig);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== "GET") return cors(new Response(JSON.stringify({ error: "Use GET" }), { status: 405 }));

  const privateKey = Deno.env.get("IMAGEKIT_PRIVATE_KEY");
  if (!privateKey) return cors(new Response(JSON.stringify({ error: "IMAGEKIT_PRIVATE_KEY missing" }), { status: 500 }));

  const url = new URL(req.url);
  const token = url.searchParams.get("token") || crypto.randomUUID().replace(/-/g, "");
  const expireSec = Number(url.searchParams.get("expire")) || Math.floor(Date.now() / 1000) + 60 * 10; // 10 min

  const signature = await hmacSha1Hex(privateKey, token + expireSec);

  return cors(new Response(JSON.stringify({ token, expire: expireSec, signature }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  }));
});
