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

  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || '';
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!SERVICE_KEY || !SUPABASE_URL) return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));
  if (!RESEND_API_KEY) return cors(new Response(JSON.stringify({ error: 'RESEND_API_KEY missing' }), { status: 500 }));

  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4?dts");
  const client = createClient(SUPABASE_URL, SERVICE_KEY);

  try {
    // fetch queued notifications
    const { data: queued, error } = await client
      .from('notifications')
      .select('*')
      .eq('status', 'queued')
      .order('created_at', { ascending: true })
      .limit(50);

    if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
    if (!queued || queued.length === 0) return cors(new Response(JSON.stringify({ ok: true, processed: 0 }), { status: 200 }));

    // helper send with retry on 429
    const sendWithRetries = async (from:string, to:string, subject:string, html:string) => {
      const maxAttempts = 4;
      let attempt = 0;
      let last: any = null;
      while (attempt < maxAttempts) {
        attempt++;
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: 'POST',
            headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from, to: [to], subject, html }),
          });
          const text = await res.text().catch(() => '');
          let parsed:any = null; try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
          last = { status: res.status, ok: res.ok, text, data: parsed };
          if (res.ok) return last;
          if (res.status === 429) {
            const wait = Math.min(500 * Math.pow(2, attempt-1), 2000);
            console.log(`Rate limited, attempt=${attempt}, waiting ${wait}ms`);
            await new Promise(r => setTimeout(r, wait));
            continue;
          }
          return last;
        } catch (err:any) {
          last = { status: 0, ok: false, text: String(err?.message || err) };
          const wait = Math.min(500 * Math.pow(2, attempt-1), 2000);
          await new Promise(r => setTimeout(r, wait));
        }
      }
      return last;
    };

    const results: any[] = [];

    for (const n of queued) {
      const payload = n.payload || {};
      let candidates: string[] = Array.isArray(payload.send_candidates) && payload.send_candidates.length ? [...payload.send_candidates] : [];
      // ensure at least one candidate (fallback to resend.dev)
      if (candidates.length === 0) candidates = [null];
      else {
        // prefer send.www.* hosts first when present
        candidates.sort((a,b) => {
          if (!a) return 1;
          if (!b) return -1;
          const aw = String(a).includes('www');
          const bw = String(b).includes('www');
          if (aw === bw) return 0;
          return aw ? -1 : 1;
        });
      }

      let sent = false;
      let sendResp: any = null;
      for (const host of candidates) {
        const from = host ? `${payload.hotel_name || 'Hotel'} <deno-reply@${host}>` : `${payload.hotel_name || 'Hotel'} <onboarding@resend.dev>`;
        const subject = n.template === 'reservation_admin_confirmation' ? `Nova reserva #${n.reservation_id}` : `${payload.hotel_name}: sua reserva #${n.reservation_id} foi confirmada`;
        const html = n.template === 'reservation_admin_confirmation' ? (
          `<!doctype html><html><body>${payload ? JSON.stringify(payload) : ''}</body></html>`
        ) : (`<!doctype html><html><body>${payload ? JSON.stringify(payload) : ''}</body></html>`);

        sendResp = await sendWithRetries(from, n.to_email, subject, html);

        // respect rate limit 2 req/sec
        await new Promise(r => setTimeout(r, 500));

        if (sendResp && sendResp.ok) {
          sent = true;
          break;
        }
        // if domain validation error, try next candidate
        if (sendResp && typeof sendResp.text === 'string' && sendResp.text.toLowerCase().includes('not verified')) continue;
        // otherwise stop
        break;
      }

      // update notification
      const status = sent ? 'sent' : 'failed';
      const updatePayload = { ...n.payload, send_result: sendResp ? sendResp.data : null };
      const { error: upErr } = await client.from('notifications').update({ status, payload: updatePayload }).eq('id', n.id);
      if (upErr) console.log('Failed to update notification', n.id, upErr.message);

      results.push({ id: n.id, status, sendResp });
    }

    return cors(new Response(JSON.stringify({ ok: true, processed: results.length, results }), { status: 200 }));
  } catch (e:any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
