import { serve } from "https://deno.land/std@0.201.0/http/server.ts";

function corsHeaders() {
  const h = new Headers();
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
  return h;
}

const MAX_RETRIES = 3;

async function sendEmailWithHost(resendKey: string, payload: any, fromHost?: string) {
  const from = fromHost ? `Test <deno-reply@${fromHost}>` : (payload.from || 'Test <onboarding@resend.dev>');
  const body = { ...payload, from, to: Array.isArray(payload.to) ? payload.to : [payload.to] };

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ from: body.from, to: body.to, subject: body.subject || 'Test Resend', html: body.html || '<p>test</p>' })
      });

      const text = await resp.text().catch(() => '');
      let json: any = null;
      try { json = JSON.parse(text); } catch { json = { raw: text }; }

      return { status: resp.status, ok: resp.ok, data: json };
    } catch (err) {
      // network error - retry with backoff
      const backoff = 200 * Math.pow(2, attempt);
      await new Promise(r => setTimeout(r, backoff));
      continue;
    }
  }

  return { status: 0, ok: false, data: { error: 'failed after retries' } };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders() });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Use POST' }), { status: 405, headers: corsHeaders() });

  try {
    const body = await req.json();
    const to = body.to;
    if (!to) return new Response(JSON.stringify({ error: 'missing to' }), { status: 400, headers: corsHeaders() });

    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    if (!RESEND_API_KEY) return new Response(JSON.stringify({ error: 'RESEND_API_KEY missing' }), { status: 500, headers: corsHeaders() });

    const domainInputRaw = String(body.send_subdomain || body.domain || '').replace(/https?:\/\//, '').replace(/\/$/, '').trim();
    const domainInput = domainInputRaw || undefined;

    // Build candidate hosts. Preference order:
    // - explicit send_subdomain (if provided and starts with send.)
    // - send.www.domain
    // - send.domain
    // - undefined (use default onboarding address)
    const candidates: (string | undefined)[] = [];

    if (domainInput) {
      if (domainInput.startsWith('send.')) candidates.push(domainInput);
      else candidates.push(`send.www.${domainInput}`);
      if (!domainInput.startsWith('send.')) candidates.push(`send.${domainInput}`);
    }

    // ensure unique and finally push undefined as last resort
    const uniq = Array.from(new Set(candidates));
    uniq.push(undefined);

    // Try each candidate until success or no more candidates
    const results: any[] = [];
    for (const candidate of uniq) {
      const res = await sendEmailWithHost(RESEND_API_KEY, body, candidate);
      results.push({ candidate, ...res });

      // success: return
      if (res.ok) {
        return new Response(JSON.stringify({ ok: true, candidate, status: res.status, data: res.data }), { status: 200, headers: corsHeaders() });
      }

      // if validation error about domain, continue to next candidate
      const msg = (res.data && (res.data.message || res.data.error || res.data?.raw?.message)) || '';
      const statusCode = res.status || (res.data && res.data.statusCode) || 0;

      if (statusCode === 403 && /domain is not verified|not verified|validation_error/i.test(String(msg))) {
        // try next candidate
        continue;
      }

      // if 429 rate limit, we could retry same candidate a few times (already retried in sendEmailWithHost)
      // for other errors, stop and return the upstream response
      return new Response(JSON.stringify({ ok: false, attempted: results }), { status: 200, headers: corsHeaders() });
    }

    // If we exit loop without success
    return new Response(JSON.stringify({ ok: false, attempted: results }), { status: 200, headers: corsHeaders() });

  } catch (e: any) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500, headers: corsHeaders() });
  }
});
