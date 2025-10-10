function cors(res: Response) {
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  h.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
  return new Response(res.body, { status: res.status, headers: h });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  try {
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
    if (!SERVICE_KEY || !SUPABASE_URL) {
      return cors(new Response(JSON.stringify({ error: 'SERVICE_KEY_OR_URL_MISSING' }), { status: 500 }));
    }

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4?dts');
    const client = createClient(SUPABASE_URL, SERVICE_KEY);

    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    const hotel_id = url.searchParams.get('hotel_id');

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await client.from('color_palettes').select('*').eq('id', id).maybeSingle();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }
      let q: any = client.from('color_palettes').select('*');
      if (hotel_id) q = q.eq('hotel_id', hotel_id);
      const { data, error } = await q.order('is_default', { ascending: false }).order('created_at', { ascending: true });
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    const body = await req.json().catch(() => ({}));

    if (req.method === 'POST') {
      // Support special action: seed_defaults
      if (body && body.action === 'seed_defaults') {
        const hid = body.hotel_id || hotel_id;
        if (!hid) return cors(new Response(JSON.stringify({ error: 'hotel_id is required' }), { status: 400 }));

        // If already seeded (has any rows), return existing
        const { data: existing, error: exErr } = await client.from('color_palettes').select('id').eq('hotel_id', hid).limit(1);
        if (exErr) return cors(new Response(JSON.stringify({ error: exErr.message }), { status: 500 }));
        if (existing && existing.length > 0) {
          const { data } = await client.from('color_palettes').select('*').eq('hotel_id', hid).order('is_default', { ascending: false }).order('created_at', { ascending: true });
          return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
        }

        const palettes = getDefaultPalettes(hid);
        const { data, error } = await client.from('color_palettes').insert(palettes).select();
        if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
        return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
      }

      const payload: any = {
        hotel_id: body.hotel_id || hotel_id,
        name: String(body.name || '').trim() || 'Paleta',
        tokens: ensureContrastTokens(normalizeTokens(body.tokens || {})),
        is_default: !!body.is_default,
      };
      if (!payload.hotel_id) return cors(new Response(JSON.stringify({ error: 'hotel_id is required' }), { status: 400 }));

      if (payload.is_default) {
        await client.from('color_palettes').update({ is_default: false }).eq('hotel_id', payload.hotel_id);
      }

      const { data, error } = await client.from('color_palettes').insert(payload).select();
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'PUT') {
      if (!body.id) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const update: any = {};
      if (body.name !== undefined) update.name = String(body.name || '').trim();
      if (body.tokens !== undefined) update.tokens = ensureContrastTokens(normalizeTokens(body.tokens || {}));
      if (body.is_default !== undefined) update.is_default = !!body.is_default;

      // If making default, unset others for the same hotel
      if (update.is_default) {
        const { data: row, error: rErr } = await client.from('color_palettes').select('hotel_id').eq('id', body.id).maybeSingle();
        if (rErr) return cors(new Response(JSON.stringify({ error: rErr.message }), { status: 500 }));
        if (row?.hotel_id) {
          await client.from('color_palettes').update({ is_default: false }).eq('hotel_id', row.hotel_id);
        }
      }

      const { data, error } = await client.from('color_palettes').update(update).eq('id', body.id).select();
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true, data }), { status: 200 }));
    }

    if (req.method === 'DELETE') {
      const delId = id || body.id;
      if (!delId) return cors(new Response(JSON.stringify({ error: 'missing id' }), { status: 400 }));
      const { error } = await client.from('color_palettes').delete().eq('id', delId);
      if (error) return cors(new Response(JSON.stringify({ error: error.message }), { status: 500 }));
      return cors(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }

    return cors(new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 }));
  } catch (e: any) {
    return cors(new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 }));
  }
});

function normalizeTokens(input: Record<string, any>): Record<string, string> {
  const out: Record<string, string> = {};
  Object.entries(input || {}).forEach(([k, v]) => {
    const key = String(k).trim();
    if (!key) return;
    const val = typeof v === 'string' ? v.trim() : String(v);
    if (val) out[key] = val;
  });
  return out;
}

// Helpers to compute contrast color (black or white) from input color formats
function hslToRgb(h: number, s: number, l: number) {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))];
}

function parseColorToRgb(value: string): [number, number, number] | null {
  if (!value) return null;
  const v = value.trim();
  // hex (#rrggbb)
  const hex = /^#?([0-9a-fA-F]{6})$/i.exec(v);
  if (hex) {
    const cols = hex[1];
    return [parseInt(cols.substr(0,2),16), parseInt(cols.substr(2,2),16), parseInt(cols.substr(4,2),16)];
  }
  // h s% l% (e.g. 210 15% 15% or hsl(...))
  const hslNums = /^(?:hsl\(|)?\s*(\d{1,3})\s+([0-9]{1,3})%\s+([0-9]{1,3})%/i.exec(v);
  if (hslNums) {
    const h = Number(hslNums[1]);
    const s = Number(hslNums[2]);
    const l = Number(hslNums[3]);
    return hslToRgb(h, s, l);
  }
  // rgb(r,g,b)
  const rgbMatch = /rgb\s*\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/i.exec(v);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
}

function getContrastBlackOrWhiteForColor(value: string): string {
  try {
    const rgb = parseColorToRgb(value);
    if (!rgb) return '#000000';
    const [r,g,b] = rgb;
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 155 ? '#000000' : '#FFFFFF';
  } catch (e) {
    return '#000000';
  }
}

function ensureContrastTokens(tokens: Record<string, string>) {
  if (!tokens) return tokens;
  // Foreground (text) based on background
  if (!tokens['foreground'] && tokens['background']) {
    tokens['foreground'] = getContrastBlackOrWhiteForColor(tokens['background']).replace('#','') || tokens['foreground'];
  }
  // primary-foreground based on primary
  if (!tokens['primary-foreground'] && tokens['primary']) {
    tokens['primary-foreground'] = getContrastBlackOrWhiteForColor(tokens['primary']).replace('#','') || tokens['primary-foreground'];
  }
  // card-foreground
  if (!tokens['card-foreground'] && tokens['card']) {
    tokens['card-foreground'] = getContrastBlackOrWhiteForColor(tokens['card']).replace('#','') || tokens['card-foreground'];
  }
  return tokens;
}

function getDefaultPalettes(hotel_id: string) {
  // 1) Luxo Dourado (base atual)
  const luxo = {
    hotel_id,
    name: 'Luxo Dourado',
    is_default: true,
    tokens: {
      background: '40 20% 98%',
      foreground: '210 15% 15%',
      card: '45 100% 96%',
      'card-foreground': '210 15% 15%',
      popover: '45 100% 97%',
      'popover-foreground': '210 15% 15%',
      primary: '45 90% 55%',
      'primary-foreground': '210 15% 15%',
      'primary-hover': '45 85% 50%',
      'primary-light': '45 95% 85%',
      secondary: '210 45% 25%',
      'secondary-foreground': '0 0% 98%',
      'secondary-hover': '210 45% 20%',
      accent: '200 25% 90%',
      'accent-foreground': '210 15% 15%',
      muted: '40 15% 95%',
      'muted-foreground': '210 10% 45%',
      success: '145 65% 45%',
      'success-foreground': '0 0% 98%',
      warning: '45 95% 55%',
      'warning-foreground': '210 15% 15%',
      destructive: '0 70% 55%',
      'destructive-foreground': '0 0% 98%',
      border: '40 15% 88%',
      input: '40 15% 88%',
      ring: '45 90% 55%',
      'navbar-background': '210 15% 8%',
      'navbar-border': '210 15% 18%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '210 15% 10%',
      'footer-foreground': '40 20% 95%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(210,15%,15%,0) 0%, hsla(210,15%,15%,0.75) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.5) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  // 2) Azul Marinho
  const azul = {
    hotel_id,
    name: 'Azul Marinho',
    is_default: false,
    tokens: {
      background: '210 25% 97%',
      foreground: '215 28% 17%',
      card: '210 30% 98%',
      'card-foreground': '215 28% 17%',
      popover: '210 30% 98%',
      'popover-foreground': '215 28% 17%',
      primary: '210 60% 40%',
      'primary-foreground': '0 0% 98%',
      'primary-hover': '210 60% 36%',
      'primary-light': '210 60% 90%',
      secondary: '215 26% 25%',
      'secondary-foreground': '0 0% 98%',
      'secondary-hover': '215 26% 20%',
      accent: '205 50% 92%',
      'accent-foreground': '215 28% 17%',
      muted: '210 20% 92%',
      'muted-foreground': '215 16% 45%',
      success: '150 45% 42%',
      'success-foreground': '0 0% 98%',
      warning: '38 90% 58%',
      'warning-foreground': '215 28% 17%',
      destructive: '0 72% 52%',
      'destructive-foreground': '0 0% 98%',
      border: '210 20% 88%',
      input: '210 20% 88%',
      ring: '210 60% 40%',
      'navbar-background': '210 25% 96%',
      'navbar-border': '210 20% 88%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '210 30% 98%',
      'footer-foreground': '215 28% 17%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(215,28%,17%,0) 0%, hsla(215,28%,17%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  // 3) Verde Esmeralda
  const esmeralda = {
    hotel_id,
    name: 'Verde Esmeralda',
    is_default: false,
    tokens: {
      background: '140 20% 97%',
      foreground: '160 20% 15%',
      card: '140 30% 98%',
      'card-foreground': '160 20% 15%',
      popover: '140 30% 98%',
      'popover-foreground': '160 20% 15%',
      primary: '160 60% 38%',
      'primary-foreground': '0 0% 98%',
      'primary-hover': '160 60% 34%',
      'primary-light': '160 60% 90%',
      secondary: '155 25% 24%',
      'secondary-foreground': '0 0% 98%',
      'secondary-hover': '155 25% 20%',
      accent: '150 40% 92%',
      'accent-foreground': '160 20% 15%',
      muted: '140 20% 92%',
      'muted-foreground': '160 12% 45%',
      success: '145 65% 42%',
      'success-foreground': '0 0% 98%',
      warning: '45 90% 55%',
      'warning-foreground': '160 20% 15%',
      destructive: '0 70% 52%',
      'destructive-foreground': '0 0% 98%',
      border: '140 18% 86%',
      input: '140 18% 86%',
      ring: '160 60% 38%',
      'navbar-background': '140 30% 96%',
      'navbar-border': '140 18% 86%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '140 30% 98%',
      'footer-foreground': '160 20% 15%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(160,20%,15%,0) 0%, hsla(160,20%,15%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  // 4) Bordeaux Clássico
  const bordeaux = {
    hotel_id,
    name: 'Bordeaux Clássico',
    is_default: false,
    tokens: {
      background: '8 20% 97%',
      foreground: '350 20% 15%',
      card: '8 30% 98%',
      'card-foreground': '350 20% 15%',
      popover: '8 30% 98%',
      'popover-foreground': '350 20% 15%',
      primary: '350 60% 40%',
      'primary-foreground': '0 0% 98%',
      'primary-hover': '350 60% 36%',
      'primary-light': '350 60% 90%',
      secondary: '355 22% 24%',
      'secondary-foreground': '0 0% 98%',
      'secondary-hover': '355 22% 20%',
      accent: '8 35% 92%',
      'accent-foreground': '350 20% 15%',
      muted: '8 20% 92%',
      'muted-foreground': '350 12% 45%',
      success: '145 60% 42%',
      'success-foreground': '0 0% 98%',
      warning: '40 90% 55%',
      'warning-foreground': '350 20% 15%',
      destructive: '0 72% 52%',
      'destructive-foreground': '0 0% 98%',
      border: '8 18% 86%',
      input: '8 18% 86%',
      ring: '350 60% 40%',
      'navbar-background': '8 30% 96%',
      'navbar-border': '8 18% 86%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '8 30% 98%',
      'footer-foreground': '350 20% 15%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(350,20%,15%,0) 0%, hsla(350,20%,15%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  // 5) Neutro Grafite
  const grafite = {
    hotel_id,
    name: 'Neutro Grafite',
    is_default: false,
    tokens: {
      background: '210 10% 97%',
      foreground: '220 15% 15%',
      card: '210 10% 98%',
      'card-foreground': '220 15% 15%',
      popover: '210 10% 98%',
      'popover-foreground': '220 15% 15%',
      primary: '220 8% 25%',
      'primary-foreground': '0 0% 98%',
      'primary-hover': '220 8% 22%',
      'primary-light': '220 8% 90%',
      secondary: '220 6% 30%',
      'secondary-foreground': '0 0% 98%',
      'secondary-hover': '220 6% 26%',
      accent: '220 10% 92%',
      'accent-foreground': '220 15% 15%',
      muted: '210 10% 92%',
      'muted-foreground': '220 10% 45%',
      success: '145 45% 40%',
      'success-foreground': '0 0% 98%',
      warning: '40 85% 55%',
      'warning-foreground': '220 15% 15%',
      destructive: '0 70% 50%',
      'destructive-foreground': '0 0% 98%',
      border: '210 10% 86%',
      input: '210 10% 86%',
      ring: '220 8% 25%',
      'navbar-background': '210 12% 96%',
      'navbar-border': '210 10% 86%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '210 12% 98%',
      'footer-foreground': '220 15% 15%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(220,15%,15%,0) 0%, hsla(220,15%,15%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  return [luxo, azul, esmeralda, bordeaux, grafite];
}
