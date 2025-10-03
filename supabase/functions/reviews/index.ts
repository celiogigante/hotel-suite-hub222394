import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { serve } from 'https://deno.land/std@0.203.0/http/server.ts';

function cors(res: Response) {
  const headers = new Headers(res.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
  return new Response(res.body, { status: res.status, headers });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));

  try {
    const url = new URL(req.url);
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
    if (!SERVICE_KEY || !SUPABASE_URL) {
      return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));
    }
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4?dts');
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const id = url.searchParams.get('id');
    const hotel_id = url.searchParams.get('hotel_id');
    const status = url.searchParams.get('status');
    const user_id = url.searchParams.get('user_id');
    const reservation_id = url.searchParams.get('reservation_id');
    const is_featured = url.searchParams.get('is_featured');

    const parseBool = (value: string | null) => {
      if (value === null) return null;
      const normalized = value.trim().toLowerCase();
      return ['true', '1', 't', 'yes', 'y'].includes(normalized);
    };

    if (req.method === 'GET') {
      let query = client.from('reviews').select('*');
      if (id) query = query.eq('id', id);
      if (hotel_id) query = query.eq('hotel_id', hotel_id);
      if (status) query = query.eq('status', status);
      if (user_id) query = query.eq('user_id', user_id);
      if (reservation_id) query = query.eq('reservation_id', reservation_id);
      const featuredFlag = parseBool(is_featured);
      if (featuredFlag !== null) query = query.eq('is_featured', featuredFlag);
      query = query.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
      const single = !!id;
      const { data, error } = single ? await query.limit(1).maybeSingle() : await query;
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      const payload = single ? data : Array.isArray(data) ? data : [];
      return cors(new Response(JSON.stringify({ ok: true, data: payload }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      const ratingValue = Number(body.rating);
      const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 2000) : null;
      const payload: any = {
        hotel_id: body.hotel_id || hotel_id,
        user_id: body.user_id || null,
        rating: Number.isFinite(ratingValue) ? ratingValue : 0,
        comment,
        status: 'pending',
        is_featured: !!body.is_featured,
        reservation_id: body.reservation_id || null,
      };
      if (!payload.hotel_id || !payload.user_id || payload.rating < 1 || payload.rating > 5) {
        return cors(new Response(JSON.stringify({ error: 'invalid_payload' }), { status: 400 }));
      }
      const { data, error } = await client.from('reviews').insert(payload).select().maybeSingle();
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!id && !body.id) return cors(new Response(JSON.stringify({ error: 'id_required' }), { status: 400 }));
      const rid = id || body.id;
      const update: any = {};
      if (body.status !== undefined) {
        const normalized = String(body.status).trim().toLowerCase();
        if (!['pending', 'approved', 'rejected'].includes(normalized)) {
          return cors(new Response(JSON.stringify({ error: 'invalid_status' }), { status: 400 }));
        }
        update.status = normalized;
      }
      if (body.is_featured !== undefined) update.is_featured = !!body.is_featured;
      if (body.rating !== undefined) {
        const ratingValue = Number(body.rating);
        if (!Number.isFinite(ratingValue) || ratingValue < 1 || ratingValue > 5) {
          return cors(new Response(JSON.stringify({ error: 'invalid_rating' }), { status: 400 }));
        }
        update.rating = ratingValue;
      }
      if (body.comment !== undefined) {
        const text = typeof body.comment === 'string' ? body.comment.trim() : null;
        update.comment = text ? text.slice(0, 2000) : null;
      }
      if (body.reservation_id !== undefined) {
        update.reservation_id = body.reservation_id || null;
      }
      if (Object.keys(update).length === 0) {
        return cors(new Response(JSON.stringify({ error: 'no_fields_to_update' }), { status: 400 }));
      }
      const { data, error } = await client.from('reviews').update(update).eq('id', rid).select().maybeSingle();
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      if (!id) return cors(new Response(JSON.stringify({ error: 'id_required' }), { status: 400 }));
      const { error } = await client.from('reviews').delete().eq('id', id);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 }));
  } catch (err: any) {
    return cors(new Response(JSON.stringify({ error: String(err?.message || err) }), { status: 500 }));
  }
});
