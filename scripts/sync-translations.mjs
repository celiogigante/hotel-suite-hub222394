#!/usr/bin/env node
/*
  Usage:
    SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/sync-translations.mjs

  This script reads the local JSON files in src/i18n/locales (pt.json,en.json,es.json),
  flattens keys (dot notation) and upserts into the translations table.
*/
import fs from 'fs';
import path from 'path';
import process from 'process';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.SUPABASE_API_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  console.error('Set them and re-run, e.g. SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/sync-translations.mjs');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

function flatten(obj, prefix = '') {
  const res = {};
  for (const k of Object.keys(obj)) {
    const val = obj[k];
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof val === 'string') {
      res[key] = val;
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      Object.assign(res, flatten(val, key));
    } else {
      // ignore non-string leaves
      res[key] = String(val ?? '');
    }
  }
  return res;
}

async function loadLocaleFile(code) {
  const p = path.resolve(process.cwd(), `src/i18n/locales/${code}.json`);
  if (!fs.existsSync(p)) {
    throw new Error(`Locale file not found: ${p}`);
  }
  const raw = await fs.promises.readFile(p, 'utf8');
  return JSON.parse(raw);
}

async function main() {
  const locales = ['pt','en','es'];
  const namespace = process.env.TRANSLATION_NAMESPACE || 'default';
  for (const loc of locales) {
    console.log(`Processing locale: ${loc}`);
    const data = await loadLocaleFile(loc);
    const flat = flatten(data);
    const rows = Object.keys(flat).map((key) => ({ namespace, key, locale: loc, value: flat[key] }));
    console.log(`Upserting ${rows.length} keys for ${loc}...`);
    // batch in 500 rows per request
    const chunkSize = 500;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { data: upserted, error } = await supabase.from('translations').upsert(chunk, { onConflict: ['namespace', 'key', 'locale'] });
      if (error) {
        console.error('Upsert error:', error);
        process.exit(2);
      }
      console.log(`  Upserted ${chunk.length} rows (offset ${i})`);
    }
  }

  console.log('Sync complete.');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(10);
});
