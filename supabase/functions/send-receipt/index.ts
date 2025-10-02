import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

async function buildReceiptHtml(reservation: any, items: any[], charges: any[], hotelName: string | null) {
  const lines: string[] = [];
  lines.push(`<!doctype html><html><head><meta charset="utf-8"><title>Recibo ${reservation?.reservation_code || ''}</title></head><body style="font-family:Arial,Helvetica,sans-serif;">`);
  lines.push(`<h1>Recibo - ${hotelName || 'Hotel'}</h1>`);
  lines.push(`<p><strong>Reserva:</strong> ${reservation?.reservation_code || reservation?.id}</p>`);
  lines.push(`<p><strong>Período:</strong> ${reservation?.check_in} → ${reservation?.check_out}</p>`);
  lines.push('<hr />');

  lines.push('<h3>Diárias</h3>');
  lines.push('<table style="width:100%;border-collapse:collapse">');
  lines.push('<tr><th style="text-align:left">Dia</th><th style="text-align:right">Valor</th></tr>');
  for (const it of items) {
    lines.push(`<tr><td style="padding:6px 0">${it.day}</td><td style="text-align:right;padding:6px 0">R$ ${Number(it.nightly_rate || it.nightly_rate || 0).toFixed(2)}</td></tr>`);
  }
  lines.push('</table>');

  if (charges && charges.length) {
    lines.push('<h3>Consumos / Serviços</h3>');
    lines.push('<table style="width:100%;border-collapse:collapse">');
    lines.push('<tr><th style="text-align:left">Descrição</th><th style="text-align:right">Quantidade</th><th style="text-align:right">Unit</th><th style="text-align:right">Total</th></tr>');
    for (const c of charges) {
      lines.push(`<tr><td style="padding:6px 0">${c.description || c.name || 'Item'}</td><td style="text-align:right;padding:6px 0">${c.quantity || 1}</td><td style="text-align:right;padding:6px 0">R$ ${Number(c.unit_price || c.price || 0).toFixed(2)}</td><td style="text-align:right;padding:6px 0">R$ ${Number(c.total || ((c.unit_price||0) * (c.quantity||1))).toFixed(2)}</td></tr>`);
    }
    lines.push('</table>');
  }

  const subtotal = (items || []).reduce((s, it) => s + Number(it.nightly_rate || 0), 0) + (charges || []).reduce((s, c) => s + Number(c.total || ((c.unit_price||0)*(c.quantity||1))), 0);
  lines.push('<hr />');
  lines.push(`<h2 style="text-align:right">Total: R$ ${Number(subtotal).toFixed(2)}</h2>`);
  lines.push('</body></html>');
  return lines.join('\n');
}

serve(async (req) => {
  if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (req.method !== 'POST') return cors(new Response(JSON.stringify({ error: 'Use POST' }), { status: 405 }));
  try {
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
    if (!SERVICE_KEY || !SUPABASE_URL) return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4?dts');
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const body = await req.json().catch(() => ({}));
    const { reservation_id, to_customer_email } = body;
    if (!reservation_id) return cors(new Response(JSON.stringify({ error: 'missing reservation_id' }), { status: 400 }));

    const [{ data: reservation, error: rErr }, { data: items }, { data: charges }, { data: hotel }] = await Promise.all([
      client.from('reservations').select('*').eq('id', reservation_id).maybeSingle(),
      client.from('reservation_items').select('*').eq('reservation_id', reservation_id).order('day', { ascending: true }),
      client.from('room_charges').select('*').eq('reservation_id', reservation_id),
      client.from('hotels').select('name').eq('id', (await client.from('reservations').select('hotel_id').eq('id', reservation_id).maybeSingle()).data?.hotel_id).maybeSingle().catch(() => ({ data: null })),
    ]).catch(() => ({ data: null }));

    if (rErr) return cors(new Response(JSON.stringify({ error: rErr.message }), { status: 500 }));
    if (!reservation) return cors(new Response(JSON.stringify({ error: 'reservation not found' }), { status: 404 }));

    const hotelName = (hotel && (hotel as any).name) || null;

    const html = await buildReceiptHtml(reservation, items || [], charges || [], hotelName);

    // compute total numeric
    const total = Number((items || []).reduce((s:any, it:any) => s + Number(it.nightly_rate || 0), 0) + (charges || []).reduce((s:any, c:any) => s + Number(c.total || ((c.unit_price||0)*(c.quantity||1))), 0));

    const { data: receiptData, error: insertErr } = await client.from('receipts').insert({ reservation_id, receipt_html: html, total, currency: reservation.currency || 'BRL' }).select().single();
    if (insertErr) return cors(new Response(JSON.stringify({ error: insertErr.message }), { status: 500 }));

    // enqueue notification to admin/customer if requested
    try {
      const notifPayload = { reservation_id, receipt_id: receiptData.id, total, currency: reservation.currency || 'BRL' };
      // to_admin
      await client.from('notifications').insert({ hotel_id: reservation.hotel_id, reservation_id, to_email: reservation.customer_email || null, template: 'receipt_customer', payload: notifPayload, provider: 'resend', status: 'queued' });
      // to admin (hotel settings contact email)
      const { data: settings } = await client.from('hotel_settings').select('contact_email').eq('hotel_id', reservation.hotel_id).maybeSingle();
      if (settings?.contact_email) {
        await client.from('notifications').insert({ hotel_id: reservation.hotel_id, reservation_id, to_email: settings.contact_email, template: 'receipt_admin', payload: notifPayload, provider: 'resend', status: 'queued' });
      }
    } catch (notifErr) {
      console.warn('Failed to enqueue notifications', notifErr);
    }

    return cors(new Response(JSON.stringify({ ok: true, data: receiptData }), { status: 200 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});
