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
    if (!queued || queued.length === 0) {
      console.log('process-notifications: no queued notifications');
      return cors(new Response(JSON.stringify({ ok: true, processed: 0 }), { status: 200 }));
    }

    console.log('process-notifications: queued count ->', queued.length);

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

    // Email templates
    const adminEmailHtml = (data: any) => {
      const whatsappPhone = (data.customer_phone || '').replace(/\D/g, '');
      const whatsappLink = whatsappPhone ? `https://wa.me/55${whatsappPhone}?text=${encodeURIComponent('Olá! Recebi sua reserva #' + data.reservation_id)}` : '';
      return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#1e293b}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#0ea5e9;color:white;padding:20px;text-align:center;border-radius:8px 8px 0 0}h1{margin:0;font-size:24px}.content{background:#f8fafc;padding:30px;border-radius:0 0 8px 8px}.info-row{margin:15px 0;padding:12px;background:white;border-radius:6px}.label{font-weight:bold;color:#64748b;font-size:12px;text-transform:uppercase}.value{font-size:16px;margin-top:4px;color:#1e293b}.btn{display:inline-block;background:#25d366;color:white;padding:14px 28px;text-decoration:none;border-radius:6px;margin:20px 0;font-weight:bold}</style></head>
<body><div class="container"><div class="header"><h1>🎉 Nova Reserva Recebida!</h1></div><div class="content"><p>Uma nova reserva foi confirmada em ${data.hotel_name || 'seu hotel'}.</p><div class="info-row"><div class="label">Código da Reserva</div><div class="value">#${data.reservation_id}</div></div><div class="info-row"><div class="label">Cliente</div><div class="value">${data.customer_name}</div></div><div class="info-row"><div class="label">E-mail</div><div class="value">${data.to_customer}</div></div>${data.customer_phone ? `<div class="info-row"><div class="label">Telefone</div><div class="value">${data.customer_phone}</div></div>` : ''}<div class="info-row"><div class="label">Check-in / Check-out</div><div class="value">${data.check_in} até ${data.check_out}</div></div><div class="info-row"><div class="label">Período</div><div class="value">${data.nights} noite(s) | ${data.guests || 1} hóspede(s)</div></div><div class="info-row"><div class="label">Quarto</div><div class="value">${data.room_type_name}</div></div><div class="info-row"><div class="label">Valor Total</div><div class="value" style="font-size:20px;color:#0ea5e9">R$ ${data.total_brl}</div></div>${whatsappLink ? `<a href="${whatsappLink}" class="btn">💬 Entrar em contato via WhatsApp</a>` : ''}<p style="margin-top:30px;color:#64748b;font-size:14px">Acesse o painel administrativo para mais detalhes.</p></div></div></body>
</html>`;
    };

    const customerEmailHtml = (data: any) => {
      return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#1e293b}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:linear-gradient(135deg,#0ea5e9,#06b6d4);color:white;padding:40px 20px;text-align:center;border-radius:8px 8px 0 0}h1{margin:0;font-size:28px}.subtitle{margin-top:10px;opacity:0.9}.content{background:white;padding:30px;border:1px solid #e2e8f0;border-radius:0 0 8px 8px}.welcome{font-size:18px;color:#0ea5e9;font-weight:bold;margin-bottom:20px}.info-box{background:#f8fafc;padding:20px;border-radius:8px;margin:20px 0}.info-row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e2e8f0}.info-row:last-child{border:none}.label{color:#64748b;font-weight:600}.value{color:#1e293b;font-weight:bold}.total{background:#0ea5e9;color:white;padding:15px;border-radius:6px;text-align:center;font-size:20px;margin:20px 0}.footer{text-align:center;color:#64748b;margin-top:30px;font-size:14px}</style></head>
<body><div class="container"><div class="header"><h1>✨ Reserva Confirmada!</h1><div class="subtitle">Estamos ansiosos para recebê-lo(a)</div></div><div class="content"><div class="welcome">Olá, ${data.customer_name}!</div><p>Sua reserva foi confirmada com sucesso! Abaixo estão os detalhes da sua estadia:</p><div class="info-box"><div class="info-row"><span class="label">Código da Reserva:</span><span class="value">#${data.reservation_id}</span></div><div class="info-row"><span class="label">Hotel:</span><span class="value">${data.hotel_name || 'Hotel'}</span></div><div class="info-row"><span class="label">Check-in:</span><span class="value">${data.check_in}</span></div><div class="info-row"><span class="label">Check-out:</span><span class="value">${data.check_out}</span></div><div class="info-row"><span class="label">Noites:</span><span class="value">${data.nights}</span></div><div class="info-row"><span class="label">Tipo de Quarto:</span><span class="value">${data.room_type_name}</span></div></div><div class="total">💰 Valor Total: R$ ${data.total_brl}</div><p style="margin-top:30px">Se tiver alguma dúvida ou precisar fazer alterações, entre em contato conosco respondendo este e-mail.</p><p>Aguardamos você com todo carinho! 🏨</p><div class="footer"><p>Este é um e-mail automático de confirmação.</p><p style="margin-top:10px"><strong>${data.hotel_name || 'Hotel'}</strong></p></div></div></div></body>
</html>`;
    };

    const results: any[] = [];

    for (const n of queued) {
      console.log('process-notifications: processing id=', n.id, 'to=', n.to_email, 'template=', n.template);
      const payload = n.payload || {};
      let candidates: (string | null)[] = Array.isArray(payload.send_candidates) && payload.send_candidates.length ? [...payload.send_candidates] : [];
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

      console.log('process-notifications: candidates for', n.id, '->', JSON.stringify(candidates));

      let sent = false;
      let sendResp: any = null;
      for (const host of candidates) {
        const emailDomain = host ? host.replace(/^send\./, '') : null;
        const from = emailDomain ? `${payload.hotel_name || 'Hotel'} <no-reply@${emailDomain}>` : `${payload.hotel_name || 'Hotel'} <onboarding@resend.dev>`;
        const subject = n.template === 'reservation_admin_confirmation' ? `🔔 Nova reserva #${n.reservation_id}` : `✨ Reserva confirmada #${n.reservation_id} - ${payload.hotel_name || 'Hotel'}`;
        const html = n.template === 'reservation_admin_confirmation' 
          ? adminEmailHtml(payload)
          : customerEmailHtml(payload);

        console.log('process-notifications: attempting send from=', from, 'to=', n.to_email);
        sendResp = await sendWithRetries(from, n.to_email, subject, html);
        console.log('process-notifications: sendResp for', n.id, '->', JSON.stringify(sendResp));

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
