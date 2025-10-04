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
  if (!SERVICE_KEY || !SUPABASE_URL) {
    console.log('insertNotification: missing SERVICE_KEY or SUPABASE_URL', { hasServiceKey: !!SERVICE_KEY, hasUrl: !!SUPABASE_URL });
    return { ok: false, error: 'SERVICE_KEY_OR_URL_MISSING' };
  }
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4?dts");
  const client = createClient(SUPABASE_URL, SERVICE_KEY);
  try {
    const { data, error } = await client.from('notifications').insert({
      hotel_id: opts.hotel_id,
      reservation_id: opts.reservation_id,
      provider: opts.provider,
      template: opts.template,
      to_email: opts.to_email,
      status: opts.status,
      payload: opts.payload,
    }).select();
    if (error) return { ok: false, error: error.message };
    console.log('insertNotification: inserted row', JSON.stringify(data));
    return { ok: true, data };
  } catch (e: any) {
    console.log('insertNotification: exception', String(e?.message || e));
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
    console.log('notify-reservation: received body ->', JSON.stringify(body));
    const required = ["hotel_id", "reservation_id", "customer_name", "check_in", "check_out", "nights", "total", "room_type_name"];
    for (const k of required) if (!body[k]) return cors(new Response(JSON.stringify({ error: `Campo ausente: ${k}` }), { status: 400 }));

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) return cors(new Response(JSON.stringify({ error: "RESEND_API_KEY missing" }), { status: 500 }));

    const hotel_name = body.hotel_name || "Hotel";

    const payload = {
      reservation_id: body.reservation_id,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone || null,
      to_customer: body.to_customer,
      check_in: body.check_in,
      check_out: body.check_out,
      nights: body.nights,
      guests: body.guests || 1,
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

    console.log('notify-reservation: computed fromEmail ->', fromEmail);
    console.log('Queueing notifications (no immediate send)');

    // Build candidate hosts to include in payload for worker
    const candidates:string[] = [];
    if (body.domain && body.domain !== 'localhost') {
      const d = String(body.send_subdomain || body.domain).toLowerCase().replace(/https?:\/\//,'').replace(/\/$/,'').trim();
      const primary = d.startsWith('send.') ? d : `send.${d}`;
      // prefer send.www when possible (some domains verified as send.www.example.com)
      if (primary.includes('www')) {
        // If the primary already includes www (e.g. send.www.example.com), prefer it only
        candidates.push(primary);
      } else {
        candidates.push(primary.replace('send.', 'send.www.'));
        candidates.push(primary);
      }
    }

    console.log('notify-reservation: candidates ->', JSON.stringify(candidates));

    // Insert queued notifications for admin and customer
    let adminInsert: any = null;
    let custInsert: any = null;

    if (body.to_admin) {
      console.log('notify-reservation: inserting admin notification');
      adminInsert = await insertNotification({
        hotel_id: body.hotel_id,
        reservation_id: body.reservation_id,
        provider: 'resend',
        template: 'reservation_admin_confirmation',
        to_email: body.to_admin,
        status: 'queued',
        payload: { ...payload, send_candidates: candidates },
      });
      console.log('notify-reservation: adminInsert result ->', JSON.stringify(adminInsert));
    } else {
      console.log('notify-reservation: skipping admin notification (missing to_admin)');
    }

    if (body.to_customer) {
      console.log('notify-reservation: inserting customer notification');
      custInsert = await insertNotification({
        hotel_id: body.hotel_id,
        reservation_id: body.reservation_id,
        provider: 'resend',
        template: 'reservation_customer_confirmation',
        to_email: body.to_customer,
        status: 'queued',
        payload: { ...payload, send_candidates: candidates },
      });
      console.log('notify-reservation: custInsert result ->', JSON.stringify(custInsert));
    } else {
      console.log('notify-reservation: skipping customer notification (missing to_customer)');
    }

    return cors(new Response(JSON.stringify({ ok: true, queued: true, adminInsert, custInsert }), { status: 200 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
