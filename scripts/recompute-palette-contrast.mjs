import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE || '';
const HOTEL_ID = process.env.HOTEL_ID || getArg('--hotel') || '';
const CONCURRENCY = Number(process.env.CONCURRENCY || getArg('--concurrency') || 10);

if (!SUPABASE_URL) {
  console.error('Missing SUPABASE_URL env var');
  process.exit(1);
}
if (!SERVICE_ROLE) {
  console.error('Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_ROLE) env var');
  process.exit(1);
}

const FUNCTIONS_DOMAIN = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
const EDGE_URL = `${FUNCTIONS_DOMAIN}/color-palettes`;

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

function getArg(name) {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return '';
  const val = process.argv[idx + 1];
  return val && !val.startsWith('--') ? val : '';
}

async function listPalettes() {
  let q = supabase.from('color_palettes').select('*');
  if (HOTEL_ID) q = q.eq('hotel_id', HOTEL_ID);
  const { data, error } = await q.order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

async function edgeUpdatePalette(palette) {
  const body = { id: palette.id, tokens: palette.tokens };
  const res = await fetch(EDGE_URL, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      // Not strictly required, but helps Supabase route and logs
      'apikey': SERVICE_ROLE,
      'Authorization': `Bearer ${SERVICE_ROLE}`,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw new Error(json?.error || json?.message || `HTTP ${res.status}`);
  return json?.data?.[0] || (Array.isArray(json?.data) ? json.data[0] : json?.data) || null;
}

async function pLimit(items, limit, worker) {
  const results = new Array(items.length);
  let inFlight = 0;
  let idx = 0;
  return await new Promise((resolve, reject) => {
    const launchNext = () => {
      if (idx >= items.length && inFlight === 0) return resolve(results);
      while (inFlight < limit && idx < items.length) {
        const i = idx++;
        inFlight++;
        Promise.resolve(worker(items[i], i))
          .then((r) => { results[i] = r; })
          .catch((err) => { results[i] = { error: err instanceof Error ? err.message : String(err) }; })
          .finally(() => { inFlight--; launchNext(); });
      }
    };
    launchNext();
  });
}

async function main() {
  console.log('Recomputing contrast for color_palettes...');
  if (HOTEL_ID) console.log(`Filter: hotel_id=${HOTEL_ID}`);

  const palettes = await listPalettes();
  if (!palettes.length) {
    console.log('No palettes found.');
    return;
  }
  console.log(`Found ${palettes.length} palette(s). Updating via Edge Function: ${EDGE_URL}`);

  const updated = await pLimit(palettes, CONCURRENCY, async (p) => {
    try {
      const row = await edgeUpdatePalette(p);
      const tokens = row?.tokens || {};
      const ensured = ['foreground', 'primary-foreground', 'card-foreground'].filter((k) => k in tokens);
      return { id: p.id, name: p.name, ensured };
    } catch (err) {
      return { id: p.id, name: p.name, error: err instanceof Error ? err.message : String(err) };
    }
  });

  const failures = updated.filter((r) => r && r.error);
  const successes = updated.filter((r) => r && !r.error);

  successes.forEach((r) => {
    console.log(`✔ ${r.name} (${r.id}) – ensured: ${r.ensured.join(', ') || 'none (already present)'}`);
  });
  if (failures.length) {
    console.log('');
    console.log('Failures:');
    failures.forEach((r) => console.log(`✖ ${r.name} (${r.id}) – ${r.error}`));
  }
  console.log('');
  console.log(`Done. Success: ${successes.length}, Failed: ${failures.length}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
