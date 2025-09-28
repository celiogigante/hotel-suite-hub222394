// Deno Deploy (Supabase Edge Function): /imagekit-delete
// Deleta um arquivo no ImageKit. Aceita { fileId } ou { url } ou { name, folder }.
// NÃO requer JWT (verify_jwt=false em supabase.toml). Usa IMAGEKIT_PRIVATE_KEY via Basic Auth.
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

async function findFileIdByUrlOrName(basicAuth: string, url?: string | undefined, name?: string | undefined, folder: string = "/gallery"): Promise<string | undefined> {
  // Try list in folder and match by exact URL or name
  const max = 1000;
  const endpoint = `https://api.imagekit.io/v1/files?path=${encodeURIComponent(folder)}&limit=${max}&skip=0`;
  const r = await fetch(endpoint, { headers: { Authorization: `Basic ${basicAuth}` } });
  if (!r.ok) return undefined;
  const arr = await r.json().catch(() => null);
  if (!Array.isArray(arr)) return undefined;
  const target = (arr as any[]).find((f: any) => {
    if (url && (f.url === url || f.thumbnailUrl === url || f.thumbnail === url)) return true;
    if (name && f.name === name) return true;
    return false;
  });
  return target?.fileId || undefined;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== "POST") return cors(new Response(JSON.stringify({ error: "Use POST" }), { status: 405 }));

  const privateKey = Deno.env.get("IMAGEKIT_PRIVATE_KEY");
  if (!privateKey) return cors(new Response(JSON.stringify({ error: "IMAGEKIT_PRIVATE_KEY missing" }), { status: 500 }));

  const basic = btoa(`${privateKey}:`);
  const body = await readJson<{ fileId?: string; url?: string; name?: string; folder?: string }>(req);
  if (!body) return cors(new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 }));

  let fileId = body.fileId?.trim();
  const folder = (body.folder || "/gallery").trim();

  if (!fileId) {
    fileId = await findFileIdByUrlOrName(basic, body.url, body.name, folder);
  }

  if (!fileId) {
    return cors(new Response(JSON.stringify({ error: "fileId not found" }), { status: 404 }));
  }

  const delEndpoint = `https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`;
  const dr = await fetch(delEndpoint, { method: "DELETE", headers: { Authorization: `Basic ${basic}` } });
  if (!dr.ok) {
    const t = await dr.text().catch(() => "");
    return cors(new Response(JSON.stringify({ error: "delete failed", status: dr.status, body: t }), { status: 502 }));
  }

  return cors(new Response(JSON.stringify({ ok: true, fileId }), { status: 200, headers: { "Content-Type": "application/json" } }));
});
