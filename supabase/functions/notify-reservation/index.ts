// Supabase Edge Function: /notify-reservation
// Sends professional confirmation emails (admin and customer) via Resend and logs notifications.
// Requires RESEND_API_KEY in Functions Secrets. Optionally SUPABASE_SERVICE_ROLE_KEY for DB inserts.
// JWT verification disabled in supabase.toml for public trigger from frontend.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

async function insertNotification(opts: {
  hotel_id: string;
  reservation_id: string;
  provider: string;
  template: string;
  to_email: string | null;
  status: "queued" | "sent" | "failed";
  payload: any;
}) {
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || '';
  if (!SERVICE_KEY || !SUPABASE_URL) return { ok: false, error: 'SERVICE_KEY_OR_URL_MISSING' };
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4?dts");
  const client = createClient(SUPABASE_URL, SERVICE_KEY);
  try {
    const { error } = await client.from('notifications').insert({
      hotel_id: opts.hotel_id,
      reservation_id: opts.reservation_id,
      provider: opts.provider,
      template: opts.template,
      to_email: opts.to_email,
      status: opts.status,
      payload: opts.payload,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message || e) };
  }
}

function adminEmailHtml(data: any) {
  const { reservation_id, customer_name, to_customer, check_in, check_out, nights, total_brl, room_type_name } = data;
  return `
  <div style="font-family: Arial, sans-serif; color:#0f172a;">
    <h2>Nova reserva confirmada</h2>
    <p><strong>Código:</strong> ${reservation_id}</p>
    <p><strong>Cliente:</strong> ${customer_name} (${to_customer})</p>
    <p><strong>Período:</strong> ${check_in} a ${check_out} (${nights} noite(s))</p>
    <p><strong>Quarto:</strong> ${room_type_name}</p>
    <p><strong>Total:</strong> R$ ${total_brl}</p>
    <hr />
    <p>Ver detalhes no painel administrativo.</p>
  </div>`;
}

function customerEmailHtml(data: any) {
  const { reservation_id, customer_name, check_in, check_out, nights, total_brl, room_type_name, hotel_name } = data;
  return `
  <div style="font-family: Arial, sans-serif; color:#0f172a;">
    <h2>Reserva confirmada - ${hotel_name || 'Hotel'}</h2>
    <p>Olá, ${customer_name}!</p>
    <p>Sua reserva foi confirmada com sucesso. Abaixo os detalhes:</p>
    <ul>
      <li><strong>Código:</strong> ${reservation_id}</li>
      <li><strong>Período:</strong> ${check_in} a ${check_out} (${nights} noite(s))</li>
      <li><strong>Quarto:</strong> ${room_type_name}</li>
      <li><strong>Total:</strong> R$ ${total_brl}</li>
    </ul>
    <p>Será um prazer recebê-lo. Qualquer dúvida, responda este e-mail.</p>
  </div>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== "POST") return cors(new Response(JSON.stringify({ error: "Use POST" }), { status: 405 }));

  try {
    const body = await req.json();
    const required = ["hotel_id", "reservation_id", "to_admin", "to_customer", "customer_name", "check_in", "check_out", "nights", "total", "room_type_name"];
    for (const k of required) if (!body[k]) return cors(new Response(JSON.stringify({ error: `Campo ausente: ${k}` }), { status: 400 }));

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) return cors(new Response(JSON.stringify({ error: "RESEND_API_KEY missing" }), { status: 500 }));

    const hotel_name = body.hotel_name || "Hotel";

    const payload = {
      reservation_id: body.reservation_id,
      customer_name: body.customer_name,
      to_customer: body.to_customer,
      check_in: body.check_in,
      check_out: body.check_out,
      nights: body.nights,
      total_brl: Number(body.total).toFixed(2),
      room_type_name: body.room_type_name,
      hotel_name,
    };

    // Use default Resend domain for testing or verified custom domain
    // Based on DNS records, use send subdomain for custom domains.
    // Keep `www` if present (Resend may verify send.www.example.com).
    // Allow explicit override via body.send_subdomain (e.g. "send.www.example.com").
    let fromEmail: string;
    if (body.domain && body.domain !== 'localhost') {
      const domainInput = String(body.send_subdomain || body.domain)
        .toLowerCase()
        .replace(/https?:\/\//, '')
        .replace(/\/$/, '')
        .trim();
      const host = domainInput.startsWith('send.') ? domainInput : `send.${domainInput}`;
      fromEmail = `${hotel_name} <deno-reply@${host}>`;
    } else {
      fromEmail = `${hotel_name} <onboarding@resend.dev>`;
    }

    console.log('Sending from:', fromEmail);

    // helper: validate uuid
    const isValidUuid = (v:any) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

    // helper: send with retries on 429
    const sendWithRetries = async (from:string, to:string, subject:string, html:string) => {
      const maxAttempts = 4;
      let attempt = 0;
      let last: any = null;
      while (attempt < maxAttempts) {
        attempt++;
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { "Authorization": `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from, to: [to], subject, html }),
          });
          const text = await res.text().catch(() => '');
          let parsed:any = null; try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
          last = { status: res.status, ok: res.ok, text, data: parsed };
          if (res.ok) return last;
          if (res.status === 429) {
            const wait = Math.min(500 * Math.pow(2, attempt-1), 2000);
            console.log(`Resend rate limited, attempt=${attempt}, wait=${wait}`);
            await new Promise(r => setTimeout(r, wait));
            continue;
          }
          // other non-ok
          return last;
        } catch (err:any) {
          last = { status: 0, ok: false, text: String(err?.message||err) };
          const wait = Math.min(500 * Math.pow(2, attempt-1), 2000);
          await new Promise(r => setTimeout(r, wait));
        }
      }
      return last;
    };

    // Build candidate hosts to try (preserve www if present)
    const candidates:string[] = [];
    if (body.domain && body.domain !== 'localhost') {
      const d = String(body.send_subdomain || body.domain).toLowerCase().replace(/https?:\/\//,'').replace(/\/$/,'').trim();
      const primary = d.startsWith('send.') ? d : `send.${d}`;
      candidates.push(primary);
      if (primary.startsWith('send.www.')) candidates.push(primary.replace('send.www.', 'send.'));
      else candidates.push(primary.replace('send.', 'send.www.'));
    }

    // Try sending to admin using candidates
    let adminOk = false;
    let adminText = '';
    let adminInsert: any = { ok: false, error: 'not attempted' };
    for (const host of (candidates.length ? candidates : [null])) {
      const fromAddr = host ? `${hotel_name} <deno-reply@${host}>` : `${hotel_name} <onboarding@resend.dev>`;
      console.log('Trying send to admin from', fromAddr);
      const r = await sendWithRetries(fromAddr, body.to_admin, `Nova reserva #${body.reservation_id}`, adminEmailHtml(payload));
      adminText = r?.text || '';
      adminOk = !!r?.ok;
      if (adminOk) break;
      // if domain validation error, continue to next candidate
      if (r && typeof r.text === 'string' && r.text.toLowerCase().includes('not verified')) continue;
      break; // other error: stop trying
    }

    // insert notification (only if hotel_id is a valid uuid, otherwise skip with null)
    const hid = isValidUuid(body.hotel_id) ? body.hotel_id : null;
    adminInsert = await insertNotification({
      hotel_id: hid as any,
      reservation_id: body.reservation_id,
      provider: 'resend',
      template: 'reservation_admin_confirmation',
      to_email: body.to_admin,
      status: adminOk ? 'sent' : 'failed',
      payload,
    });

    // Try sending to customer using candidates
    let custOk = false;
    let custText = '';
    let custInsert: any = { ok: false, error: 'not attempted' };
    for (const host of (candidates.length ? candidates : [null])) {
      const fromAddr = host ? `${hotel_name} <deno-reply@${host}>` : `${hotel_name} <onboarding@resend.dev>`;
      console.log('Trying send to customer from', fromAddr);
      const r = await sendWithRetries(fromAddr, body.to_customer, `${hotel_name}: sua reserva #${body.reservation_id} foi confirmada`, customerEmailHtml(payload));
      custText = r?.text || '';
      custOk = !!r?.ok;
      if (custOk) break;
      if (r && typeof r.text === 'string' && r.text.toLowerCase().includes('not verified')) continue;
      break;
    }

    const hid2 = isValidUuid(body.hotel_id) ? body.hotel_id : null;
    custInsert = await insertNotification({
      hotel_id: hid2 as any,
      reservation_id: body.reservation_id,
      provider: 'resend',
      template: 'reservation_customer_confirmation',
      to_email: body.to_customer,
      status: custOk ? 'sent' : 'failed',
      payload,
    });

    return cors(new Response(JSON.stringify({ ok: true, adminOk, custOk, adminText, custText, adminInsert, custInsert }), { status: 200 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
