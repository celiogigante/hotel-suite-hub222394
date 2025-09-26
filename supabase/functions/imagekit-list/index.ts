// Deno Deploy (Supabase Edge Function): /imagekit-list
// Lista arquivos públicos do ImageKit na pasta especificada (default: /gallery)
// NÃO requer JWT (verify_jwt=false em supabase.toml). Usa IMAGEKIT_PRIVATE_KEY via Basic Auth.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== "GET") return cors(new Response(JSON.stringify({ error: "Use GET" }), { status: 405 }));

  const privateKey = Deno.env.get("IMAGEKIT_PRIVATE_KEY");
  if (!privateKey) return cors(new Response(JSON.stringify({ error: "IMAGEKIT_PRIVATE_KEY missing" }), { status: 500 }));

  const url = new URL(req.url);
  const folder = url.searchParams.get("folder") || "/gallery";
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 50)));
  const skip = Math.max(0, Number(url.searchParams.get("skip") || 0));

  const endpoint = `https://api.imagekit.io/v1/files?path=${encodeURIComponent(folder)}&limit=${limit}&skip=${skip}&sort=DESC`;
  const basic = btoa(`${privateKey}:`);
  const r = await fetch(endpoint, { headers: { Authorization: `Basic ${basic}` } });
  if (!r.ok) {
    const text = await r.text().catch(() => "");
    return cors(new Response(JSON.stringify({ error: "ImageKit list failed", status: r.status, body: text }), { status: 502 }));
  }
  const json = await r.json();
  // json é um array de arquivos; vamos reduzir os campos
  const items = Array.isArray(json)
    ? json.map((f: any) => ({
        fileId: f.fileId,
        name: f.name,
        url: f.url,
        thumbnail: f.thumbnailUrl || f.thumbnail || null,
        width: f.width || null,
        height: f.height || null,
        size: f.size || null,
      }))
    : [];

  return cors(new Response(JSON.stringify({ items }), { status: 200, headers: { "Content-Type": "application/json" } }));
});
