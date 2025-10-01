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
  if (req.method !== "POST") return cors(new Response(JSON.stringify({ error: "Use POST" }), { status: 405 }));

  try {
    const body = await req.json();
    const to = body.to;
    if (!to) return cors(new Response(JSON.stringify({ error: 'missing to' }), { status: 400 }));

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) return cors(new Response(JSON.stringify({ error: "RESEND_API_KEY missing" }), { status: 500 }));

    const domainInput = String(body.send_subdomain || body.domain || '').replace(/https?:\/\//, '').replace(/\/$/, '').trim();
    const host = domainInput ? (domainInput.startsWith('send.') ? domainInput : `send.${domainInput}`) : undefined;
    const from = host ? `Test <deno-reply@${host}>` : (body.from || 'Test <onboarding@resend.dev>');

    const payload = {
      from,
      to: Array.isArray(to) ? to : [to],
      subject: body.subject || 'Test Resend',
      html: body.html || '<p>test</p>'
    };

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const text = await res.text().catch(() => '');
    let json: any = null;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }

    return cors(new Response(JSON.stringify({ status: res.status, ok: res.ok, data: json }), { status: 200 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
