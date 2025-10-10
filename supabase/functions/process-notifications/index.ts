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
    const sendWithRetries = async (from:string, to:string, subject:string, html:string, text:string) => {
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
          const responseText = await res.text().catch(() => '');
          let parsed:any = null; try { parsed = JSON.parse(responseText); } catch { parsed = { raw: responseText }; }
          last = { status: res.status, ok: res.ok, text: responseText, data: parsed };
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
      const hotelWhats = (data.hotel_contact_phone || '').replace(/\D/g, '');
      const hotelWhatsLink = hotelWhats ? `https://wa.me/${hotelWhats.startsWith('55') ? hotelWhats : '55'+hotelWhats}` : '';
      return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;line-height:1.5;color:#1f2937;background:#ffffff;margin:0;padding:0}table{border-collapse:collapse;width:100%}td{padding:6px 0;font-size:14px;color:#1f2937}.label{font-weight:600;color:#4b5563;text-transform:uppercase;font-size:12px;padding-top:12px}a.button{display:inline-block;background:#2563eb;color:#ffffff!important;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;margin-top:16px}.footer{margin-top:24px;padding-top:12px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px}</style></head>
<body>
  <div style="max-width:600px;margin:0 auto;padding:24px">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
      ${data.hotel_logo_url ? `<img src="${data.hotel_logo_url}" alt="${data.hotel_name || 'Hotel'}" style="height:40px;object-fit:contain" />` : ''}
      <div style="font-weight:700;font-size:20px;color:#111827">${data.hotel_name || 'Hotel'}</div>
    </div>
    <h2 style="margin-bottom:8px;font-size:22px;font-weight:700;color:#111827">Nova reserva confirmada</h2>
    <p style="margin:0 0 16px 0;color:#374151">Um novo pedido foi registrado em ${data.hotel_name || 'seu hotel'}.</p>
    <table role="presentation" aria-label="Dados da reserva">
      <tr><td class="label">Código</td></tr>
      <tr><td>#${data.reservation_id}</td></tr>
      <tr><td class="label">Cliente</td></tr>
      <tr><td>${data.customer_name} &lt;${data.to_customer}&gt;</td></tr>
      ${data.customer_phone ? `<tr><td class="label">Telefone</td></tr><tr><td>${data.customer_phone}</td></tr>` : ''}
      <tr><td class="label">Período</td></tr>
      <tr><td>${data.check_in} até ${data.check_out} · ${data.nights} noite(s) · ${data.guests || 1} hóspede(s)</td></tr>
      <tr><td class="label">Quarto</td></tr>
      <tr><td>${data.room_type_name}</td></tr>
      <tr><td class="label">Valor total</td></tr>
      <tr><td style="font-size:18px;font-weight:700;color:#2563eb">R$ ${data.total_brl}</td></tr>
    </table>
    ${whatsappLink ? `<a href="${whatsappLink}" class="button">Responder via WhatsApp</a>` : ''}
    <div class="footer">
      ${data.hotel_contact_email ? `E-mail: ${data.hotel_contact_email}` : ''}
      ${data.hotel_contact_phone ? `<br/>WhatsApp: ${hotelWhatsLink ? `<a href='${hotelWhatsLink}'>${data.hotel_contact_phone}</a>` : data.hotel_contact_phone}` : ''}
      ${data.hotel_address ? `<br/>${data.hotel_address}` : ''}
    </div>
  </div>
</body>
</html>`;
    };

    const customerEmailHtml = (data: any) => {
      const hotelWhats = (data.hotel_contact_phone || '').replace(/\D/g, '');
      const hotelWhatsLink = hotelWhats ? `https://wa.me/${hotelWhats.startsWith('55') ? hotelWhats : '55'+hotelWhats}?text=${encodeURIComponent('Olá! Tenho uma dúvida sobre minha reserva #' + data.reservation_id)}` : '';
      return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;line-height:1.6;color:#1f2937;background:#ffffff;margin:0;padding:0}table{border-collapse:collapse;width:100%}td{padding:6px 0;font-size:14px;color:#1f2937}.label{font-weight:600;color:#4b5563;text-transform:uppercase;font-size:12px;padding-top:12px}a.button{display:inline-block;background:#25D366;color:#ffffff!important;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;margin-top:16px}.footer{margin-top:24px;padding-top:12px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px}</style></head>
<body>
  <div style="max-width:600px;margin:0 auto;padding:24px">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
      ${data.hotel_logo_url ? `<img src="${data.hotel_logo_url}" alt="${data.hotel_name || 'Hotel'}" style="height:40px;object-fit:contain" />` : ''}
      <div style="font-weight:700;font-size:20px;color:#0f172a">${data.hotel_name || 'Hotel'}</div>
    </div>
    <h2 style="margin-bottom:8px;font-size:22px;font-weight:700;color:#0f172a">Reserva confirmada</h2>
    <p style="margin:0 0 16px 0;color:#374151">Olá, ${data.customer_name}! Sua hospedagem está confirmada. Confira os detalhes:</p>
    <table role="presentation" aria-label="Dados da reserva">
      <tr><td class="label">Código</td></tr>
      <tr><td>#${data.reservation_id}</td></tr>
      <tr><td class="label">Hotel</td></tr>
      <tr><td>${data.hotel_name || 'Hotel'}</td></tr>
      <tr><td class="label">Check-in</td></tr>
      <tr><td>${data.check_in}</td></tr>
      <tr><td class="label">Check-out</td></tr>
      <tr><td>${data.check_out}</td></tr>
      <tr><td class="label">Noites</td></tr>
      <tr><td>${data.nights}</td></tr>
      <tr><td class="label">Tipo de quarto</td></tr>
      <tr><td>${data.room_type_name}</td></tr>
      <tr><td class="label">Valor total</td></tr>
      <tr><td style="font-size:18px;font-weight:700;color:#2563eb">R$ ${data.total_brl}</td></tr>
    </table>
    ${hotelWhatsLink ? `<a href="${hotelWhatsLink}" class="button">Falar com o hotel no WhatsApp</a>` : ''}
    <div class="footer">
      ${data.hotel_contact_email ? `E-mail: ${data.hotel_contact_email}` : ''}
      ${data.hotel_contact_phone ? `<br/>WhatsApp: ${data.hotel_contact_phone}` : ''}
      ${data.hotel_address ? `<br/>${data.hotel_address}` : ''}
    </div>
  </div>
</body>
</html>`;
    };

    const adminEmailText = (data: any) => {
      const lines = [
        `Nova reserva confirmada em ${data.hotel_name || 'seu hotel'}.`,
        `Código: #${data.reservation_id}`,
        `Cliente: ${data.customer_name} <${data.to_customer}>`,
        data.customer_phone ? `Telefone: ${data.customer_phone}` : null,
        `Período: ${data.check_in} até ${data.check_out} (${data.nights} noite[s])`,
        `Hóspedes: ${data.guests || 1}`,
        `Quarto: ${data.room_type_name}`,
        `Total: R$ ${data.total_brl}`,
        'Acesse o painel administrativo para acompanhar esta reserva.'
      ].filter(Boolean);
      return lines.join('\n');
    };

    const customerEmailText = (data: any) => {
      const lines = [
        `Olá, ${data.customer_name}! Sua reserva está confirmada.`,
        `Código: #${data.reservation_id}`,
        `Hotel: ${data.hotel_name || 'Hotel'}`,
        `Check-in: ${data.check_in}`,
        `Check-out: ${data.check_out}`,
        `Noites: ${data.nights}`,
        `Tipo de quarto: ${data.room_type_name}`,
        `Valor total: R$ ${data.total_brl}`,
        'Se precisar de ajuda, responda este e-mail.'
      ];
      return lines.join('\n');
    };

    const results: any[] = [];

    for (const n of queued) {
      console.log('process-notifications: processing id=', n.id, 'to=', n.to_email, 'template=', n.template);
      const payload = n.payload || {};
      let candidates: (string | null)[] = Array.isArray(payload.send_candidates) && payload.send_candidates.length ? [...payload.send_candidates] : [];
      // Ensure unique, prefer send.www first, and keep fallback (null) LAST
      candidates = candidates.reduce<(string | null)[]>((acc, item) => {
        if (acc.includes(item)) return acc;
        acc.push(item);
        return acc;
      }, []);
      candidates.sort((a, b) => {
        const aw = a ? String(a).includes('www') : false;
        const bw = b ? String(b).includes('www') : false;
        if (aw === bw) return 0;
        return aw ? -1 : 1;
      });
      // Fallback to onboarding@resend.dev as last resort
      candidates.push(null);

      console.log('process-notifications: candidates for', n.id, '->', JSON.stringify(candidates));

      let sent = false;
      let sendResp: any = null;
      outer: for (const host of candidates) {
        const variants: (string | null)[] = host
          ? Array.from(new Set([
              host,
              host.replace(/^send\./, ''),
              host.replace(/^send\./, '').replace(/^www\./, ''),
            ]))
          : [null];

        for (const v of variants) {
          const from = v ? `${payload.hotel_name || 'Hotel'} <no-reply@${v}>` : `${payload.hotel_name || 'Hotel'} <onboarding@resend.dev>`;
          const subject = n.template === 'reservation_admin_confirmation'
            ? `Nova reserva #${n.reservation_id}`
            : `Reserva confirmada #${n.reservation_id} - ${payload.hotel_name || 'Hotel'}`;
          const html = n.template === 'reservation_admin_confirmation'
            ? adminEmailHtml(payload)
            : customerEmailHtml(payload);
          const text = n.template === 'reservation_admin_confirmation'
            ? adminEmailText(payload)
            : customerEmailText(payload);

          console.log('process-notifications: attempting send from=', from, 'to=', n.to_email);
          sendResp = await sendWithRetries(from, n.to_email, subject, html, text);
          console.log('process-notifications: sendResp for', n.id, '->', JSON.stringify(sendResp));

          // respect rate limit 2 req/sec
          await new Promise(r => setTimeout(r, 500));

          if (sendResp && sendResp.ok) {
            sent = true;
            break outer;
          }
          if (sendResp && typeof sendResp.text === 'string') {
            const txt = sendResp.text.toLowerCase();
            if (txt.includes('not verified') || txt.includes('testing emails')) {
              // keep trying next variant/host
              continue;
            }
          }
          // other error: stop trying further variants
          break;
        }
        if (sent) break;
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
