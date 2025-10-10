import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';
import { isSandboxedIframe, safeStringify } from '@/lib/utils';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export type Review = {
  id: string;
  hotel_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
};

export type CreateReviewInput = {
  hotel_id: string;
  user_id: string;
  rating: number;
  comment?: string | null;
  reservation_id?: string | null;
  is_featured?: boolean;
};

export type UpdateReviewInput = {
  id: string;
  status?: ReviewStatus;
  is_featured?: boolean;
  rating?: number;
  comment?: string | null;
  reservation_id?: string | null;
};

export type ListReviewParams = {
  hotel_id?: string;
  status?: ReviewStatus;
  user_id?: string;
  reservation_id?: string;
  is_featured?: boolean;
};

const FUNCTIONS_DOMAIN = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');

type EdgeAvailabilityState = 'unknown' | 'available' | 'unavailable';
const edgeAvailabilityCache = new Map<string, EdgeAvailabilityState>();

const getEdgeCacheKey = () => {
  if (typeof window === 'undefined') return `ssr::${FUNCTIONS_DOMAIN}`;
  const origin = window.location?.origin || 'browser';
  return `${origin}::${FUNCTIONS_DOMAIN}`;
};

const markEdgeAvailability = (state: EdgeAvailabilityState) => {
  if (typeof window === 'undefined') return;
  edgeAvailabilityCache.set(getEdgeCacheKey(), state);
};

const isEdgeMarkedUnavailable = () => {
  if (typeof window === 'undefined') return false;
  return edgeAvailabilityCache.get(getEdgeCacheKey()) === 'unavailable';
};

const shouldPreferDirectSupabase = () => {
  if (typeof window === 'undefined') return false;

  try {
    if (isSandboxedIframe()) return true;
  } catch {}

  try {
    const override = window.localStorage?.getItem('prefer_supabase_direct');
    if (override && override !== 'false') return true;
  } catch {}

  // If FullStory is present in the page, prefer direct Supabase client to avoid FullStory
  // wrapping/monkey-patching fetch in sandboxed preview environments which can cause
  // opaque "Failed to fetch" errors. Detection uses common global and script src checks.
  try {
    if ((window as any)._fs_namespace) return true;
    const scripts = Array.from(document.getElementsByTagName('script') || []).map((s) => s.src || '');
    if (scripts.some((src) => /fullstory/i.test(src) || /edge\.fullstory/i.test(src))) return true;
  } catch {}

  const host = window.location?.hostname || '';
  if (!host) return false;
  // Only bypass edge on Builder preview hosts; DO NOT bypass on fly.dev
  const bypassSuffixes = ['.builder.codes', '.builder.dev'];
  if (bypassSuffixes.some((suffix) => host.endsWith(suffix))) return true;
  return false;
};

const buildFunctionUrlCandidates = (path: string): string[] => {
  if (!path) return [];
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return [path];
  }

  const trimmed = path.startsWith('/') ? path.slice(1) : path;
  const [rawPath, search = ''] = trimmed.split('?');
  const suffix = search ? `?${search}` : '';
  const cleanPath = rawPath.replace(/^\/+/, '');
  const domain = FUNCTIONS_DOMAIN.replace(/\/+$/, '');

  const withoutFunctionsPrefix = cleanPath.startsWith('functions/v1/')
    ? cleanPath.replace(/^functions\/v1\//, '')
    : cleanPath;

  const withFunctionsPrefix = cleanPath.startsWith('functions/v1/')
    ? cleanPath
    : `functions/v1/${cleanPath}`;

  const urls = [
    `${domain}/${withFunctionsPrefix}${suffix}`,
    `${domain}/${withoutFunctionsPrefix}${suffix}`,
  ];

  return Array.from(new Set(urls.filter(Boolean)));
};

async function fetchJson(path: string, opts: RequestInit = {}) {
  const candidates = buildFunctionUrlCandidates(path);
  const method = (opts.method || 'GET').toUpperCase();
  const headers = new Headers(opts.headers || {});
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  const hasBody = opts.body !== undefined && opts.body !== null && opts.body !== '';
  if (!headers.has('Content-Type') && method !== 'GET' && method !== 'HEAD' && hasBody) {
    headers.set('Content-Type', 'application/json');
  }
  if (typeof SUPABASE_PUBLISHABLE_KEY === 'string' && SUPABASE_PUBLISHABLE_KEY) {
    if (!headers.has('apikey')) headers.set('apikey', SUPABASE_PUBLISHABLE_KEY);
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${SUPABASE_PUBLISHABLE_KEY}`);
  }

  const { timeoutMs: timeoutOverride, signal: providedSignal, ...restRequestInit } = opts as RequestInit & { timeoutMs?: number };
  const timeoutMs = typeof timeoutOverride === 'number' && Number.isFinite(timeoutOverride) ? Math.max(timeoutOverride, 0) : 20000;
  const baseRequestInit = { ...restRequestInit, headers } as RequestInit;
  let urlsToTry = Array.from(new Set([...candidates, path]));
  // Normalize to absolute URLs pointing at the Supabase Functions domain when needed.
  try {
    urlsToTry = urlsToTry
      .filter(Boolean)
      .map((u) => {
        if (typeof u !== 'string') return String(u);
        if (u.startsWith('http://') || u.startsWith('https://')) return u;
        const domain = FUNCTIONS_DOMAIN.replace(/\/+$/, '');
        return `${domain}/${String(u).replace(/^\/+/, '')}`;
      });
  } catch (e) {}

  const preferDirectSupabase = shouldPreferDirectSupabase();
  // Determine if this call would perform a protected write (so we must NOT bypass the edge)
  let isProtectedWriteOperation = false;
  try {
    const first = urlsToTry[0] || path;
    const absoluteTarget = first.startsWith('http') ? first : `${FUNCTIONS_DOMAIN.replace(/\/+$/, '')}/${String(first).replace(/^\/+/, '')}`;
    const u = new URL(absoluteTarget);
    const resource = u.pathname.replace(/^\//, '').replace(/\/functions\/v1\//, '').split('/')[0];
    const resourceToTable: Record<string,string> = {
      'room-types': 'room_types',
      'home-room-cards': 'home_room_cards',
      'hotel-settings': 'hotel_settings',
      'integration-settings': 'integration_settings',
      'charges': 'room_charges',
      'cash': 'cash_movements',
      'color-palettes': 'color_palettes',
    };
    const table = resourceToTable[resource] || resource;
    const protectedWriteTables = new Set(['integration_settings', 'hotel_settings', 'color_palettes', 'reservations']);
    if (method !== 'GET' && protectedWriteTables.has(table)) {
      isProtectedWriteOperation = true;
    }
  } catch {}

  const skipEdgeFetch = isEdgeMarkedUnavailable() || (preferDirectSupabase && !isProtectedWriteOperation);

  try {
    if (skipEdgeFetch) {
      const { supabase } = await import('@/integrations/supabase/client');
      const domain = FUNCTIONS_DOMAIN.replace(/\/+$/, '');
      const targetUrl = urlsToTry[0] || path;
      const absoluteTarget = targetUrl.startsWith('http') ? targetUrl : `${domain}/${targetUrl.replace(/^\/+/, '')}`;
      const u = new URL(absoluteTarget);
      const resource = u.pathname.replace(/^\//, '').replace(/\/functions\/v1\//, '').split('/')[0];
      const params = Object.fromEntries(u.searchParams.entries());
      const tableMap = new Set([
        'hotels','hotel-settings','integration-settings','room-types','rooms','products','reservations','payments','notifications','home-room-cards','charges','receipts','reviews','cash','color-palettes'
      ]);
      const resourceToTable: Record<string,string> = {
        'room-types': 'room_types',
        'home-room-cards': 'home_room_cards',
        'hotel-settings': 'hotel_settings',
        'integration-settings': 'integration_settings',
        'charges': 'room_charges',
        'cash': 'cash_movements',
        'color-palettes': 'color_palettes',
      };
      const table = resourceToTable[resource] || resource;
      if (table && tableMap.has(resource)) {
        if (method === 'GET') {
          let q:any = (supabase as any).from(table).select('*');
          Object.entries(params).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') q = q.eq(k, v); });
          const { data, error } = await q;
          if (error) throw error;
          return { ok: true, data };
        }
        // Prevent anonymous client from performing writes on protected tables.
        const protectedWriteTables = new Set(['integration_settings', 'hotel_settings', 'color_palettes', 'reservations']);
        if (protectedWriteTables.has(table) && method !== 'GET') {
          throw new Error(`Refusing to perform write to protected table "${table}" using anonymous client fallback. Use the edge function or service role.`);
        }

        if (method === 'POST') {
          let body: any = {};
          if (opts.body) {
            const s = String(opts.body);
            try { body = JSON.parse(s); } catch {
              try {
                const paramsBody = new URLSearchParams(s);
                if (paramsBody && Array.from(paramsBody.keys()).length > 0) {
                  body = Object.fromEntries(paramsBody.entries());
                }
              } catch {}
            }
          }

          if (body && (body._method === 'DELETE' || body._method === 'delete' || body.action === 'delete')) {
            const delId = body.id || params.id;
            if (!delId) throw new Error('missing id for delete');
            if (table === 'room_charges') {
              const { data: existing, error: exErr } = await (supabase as any).from('room_charges').select('*').eq('id', delId).maybeSingle();
              if (exErr) throw exErr;
              if (!existing) return { ok: false, error: 'not_found' } as any;
              const { error: delErr } = await (supabase as any).from('room_charges').delete().eq('id', delId);
              if (delErr) throw delErr;
              try {
                const { data: sumRes, error: sumErr } = await (supabase as any)
                  .from('room_charges')
                  .select('total')
                  .eq('reservation_id', existing.reservation_id);
                if (!sumErr) {
                  const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
                  await (supabase as any).from('reservations').update({ total_amount: sum }).eq('id', existing.reservation_id);
                }
              } catch {}
              return { ok: true };
            }
            const { error } = await (supabase as any).from(table).delete().eq('id', delId);
            if (error) throw error;
            return { ok: true };
          }

          // handle special actions for color_palettes (seed defaults)
          if (table === 'color_palettes' && body && body.action === 'seed_defaults') {
            const hotelIdParam = body.hotel_id || params.hotel_id;
            if (!hotelIdParam) throw new Error('hotel_id is required');
            const defaults = (await import('@/lib/palettesDefaults')).getDefaultPalettes(hotelIdParam);
            const { data: existing } = await (supabase as any).from('color_palettes').select('id').eq('hotel_id', hotelIdParam).limit(1);
            if (existing && existing.length > 0) {
              const { data, error } = await (supabase as any).from('color_palettes').select('*').eq('hotel_id', hotelIdParam).order('is_default', { ascending: false }).order('created_at', { ascending: true });
              if (error) throw error;
              return { ok: true, data } as any;
            }
            const { data, error } = await (supabase as any).from('color_palettes').insert(defaults).select();
            if (error) throw error;
            return { ok: true, data } as any;
          }

          // Normal POST/INSERT operations
          if (table === 'room_charges') {
            const { data, error } = await (supabase as any).from('room_charges').insert(body).select();
            if (error) throw error;
            try {
              const rid = body.reservation_id;
              if (rid) {
                const { data: sumRes, error: sumErr } = await (supabase as any)
                  .from('room_charges')
                  .select('total')
                  .eq('reservation_id', rid);
                if (!sumErr) {
                  const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
                  await (supabase as any).from('reservations').update({ total_amount: sum }).eq('id', rid);
                }
              }
            } catch {}
            return { ok: true, data };
          }

          const { data, error } = await (supabase as any).from(table).insert(body).select();
          if (error) throw error;
          return { ok: true, data };
        }
        if (method === 'PUT') {
          const body = opts.body ? JSON.parse(String(opts.body)) : {};
          // Special-case upserts for hotel_settings and integration_settings
          if (table === 'hotel_settings') {
            const hotel_id = body.hotel_id || params.hotel_id;
            if (!hotel_id) throw new Error('hotel_id is required');
            const payload: any = { hotel_id };
            Object.keys(body || {}).forEach((k) => { if (k !== 'id' && k !== 'hotel_id') payload[k] = body[k]; });
            const { data, error } = await (supabase as any).from('hotel_settings').upsert(payload, { onConflict: 'hotel_id' }).select();
            if (error) throw error;
            return { ok: true, data: Array.isArray(data) ? data[0] : data };
          }
          if (table === 'integration_settings') {
            const hotel_id = body.hotel_id || params.hotel_id;
            const provider = body.provider || params.provider;
            if (!hotel_id || !provider) throw new Error('hotel_id and provider are required');
            const cfg = typeof body.config === 'string' ? (()=>{ try { return JSON.parse(body.config); } catch { return {}; } })() : (body.config || {});
            const payload: any = {
              hotel_id, provider,
              is_enabled: body.is_enabled === undefined ? false : !!body.is_enabled,
              secret_ref: typeof body.secret_ref === 'string' && body.secret_ref.trim() ? body.secret_ref.trim() : null,
              config: cfg,
            };
            const { data, error } = await (supabase as any).from('integration_settings').upsert(payload, { onConflict: 'hotel_id,provider' }).select();
            if (error) throw error;
            return { ok: true, data: Array.isArray(data) ? data[0] : data };
          }
          const id = body.id || params.id;
          if (!id) throw new Error('missing id for update');
          const update: any = { ...body };
          delete update.id;
          const { data, error } = await (supabase as any).from(table).update(update).eq('id', id).select();
          if (error) throw error;
          return { ok: true, data };
        }
        if (method === 'DELETE') {
          const id = params.id;
          if (!id) throw new Error('missing id for delete');
          if (table === 'room_charges') {
            const { data: existing, error: exErr } = await (supabase as any).from('room_charges').select('*').eq('id', id).maybeSingle();
            if (exErr) throw exErr;
            if (!existing) return { ok: false, error: 'not_found' } as any;
            const { error: delErr } = await (supabase as any).from('room_charges').delete().eq('id', id);
            if (delErr) throw delErr;
            try {
              const { data: sumRes, error: sumErr } = await (supabase as any)
                .from('room_charges')
                .select('total')
                .eq('reservation_id', existing.reservation_id);
              if (!sumErr) {
                const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
                await (supabase as any).from('reservations').update({ total_amount: sum }).eq('id', existing.reservation_id);
              }
            } catch {}
            return { ok: true };
          }
          const { error } = await (supabase as any).from(table).delete().eq('id', id);
          if (error) throw error;
          return { ok: true };
        }
      }
    }
  } catch (earlyFallbackErr) {
    console.warn('Early fallback via supabase failed', earlyFallbackErr);
    if (preferDirectSupabase) {
      markEdgeAvailability('unavailable');
    }
  }

  let res: Response | null = null;
  let fallbackRes: Response | null = null;
  let lastError: unknown = null;
  let usedUrl = '';
  let attemptedEdgeFetch = false;

  if (!skipEdgeFetch) {
    for (const candidate of urlsToTry) {
      attemptedEdgeFetch = true;
      usedUrl = candidate;
      let combinedSignal: AbortSignal | undefined = providedSignal;
      let controller: AbortController | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let abortListener: (() => void) | null = null;

      if (typeof AbortController !== 'undefined' && timeoutMs > 0) {
        controller = new AbortController();
        combinedSignal = controller.signal;
        if (providedSignal) {
          if (providedSignal.aborted) {
            controller.abort((providedSignal as any).reason);
          } else {
            abortListener = () => controller?.abort((providedSignal as any).reason);
            providedSignal.addEventListener('abort', abortListener, { once: true });
          }
        }
        timer = setTimeout(() => {
          if (controller && !controller.signal.aborted) {
            controller.abort();
          }
        }, timeoutMs);
      }

      const requestInit = combinedSignal ? { ...baseRequestInit, signal: combinedSignal } : baseRequestInit;

      try {
        const response = await fetch(candidate, { ...(requestInit as any), mode: 'cors', credentials: 'omit' });
        markEdgeAvailability('available');
        if (response.ok) {
          res = response;
          break;
        }
        if (!fallbackRes) {
          fallbackRes = response;
        }
      } catch (err: any) {
        const isAbort = err?.name === 'AbortError' || err?.message === 'Aborted';
        const message = isAbort ? `Request timed out after ${timeoutMs}ms` : (err?.message || err);
        if (!lastError) {
          lastError = isAbort ? new Error(message) : err;
        }
        console.warn(`Network fetch failed for ${candidate}:`, message);
      } finally {
        if (timer) clearTimeout(timer);
        if (abortListener && providedSignal) {
          providedSignal.removeEventListener('abort', abortListener);
        }
      }
    }

    if (attemptedEdgeFetch && !res && !fallbackRes) {
      markEdgeAvailability('unavailable');
    }
  }

  if (!res && fallbackRes) {
    res = fallbackRes;
    usedUrl = fallbackRes.url || usedUrl;
  }

  if (!res) {
    const primaryError = lastError instanceof Error ? lastError : new Error(String(lastError || 'Failed to fetch'));
    try {
      const { supabase } = await import('@/integrations/supabase/client');
      const domain = FUNCTIONS_DOMAIN.replace(/\/+$/, '');
      const targetUrl = urlsToTry[0] || path;
      const absoluteTarget = targetUrl.startsWith('http')
        ? targetUrl
        : `${domain}/${targetUrl.replace(/^\/+/g, '')}`;
      const u = new URL(absoluteTarget);
      const resource = u.pathname.replace(/^\//, '').replace(/\/functions\/v1\//, '').split('/')[0];
      const params = Object.fromEntries(u.searchParams.entries());

      const tableMap = new Set([
        'hotels','hotel-settings','integration-settings','room-types','rooms','products','reservations','payments','notifications','home-room-cards','charges','receipts','reviews','cash','color-palettes'
      ]);

      const resourceToTable: Record<string,string> = {
        'room-types': 'room_types',
        'home-room-cards': 'home_room_cards',
        'hotel-settings': 'hotel_settings',
        'integration-settings': 'integration_settings',
        'charges': 'room_charges',
        'cash': 'cash_movements',
        'color-palettes': 'color_palettes',
      };

      const table = resourceToTable[resource] || resource;

      if (table && tableMap.has(resource)) {
        if (method === 'GET') {
          let q:any = (supabase as any).from(table).select('*');
          Object.entries(params).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') q = q.eq(k, v); });
          const { data, error } = await q;
          if (error) throw error;
          return { ok: true, data };
        }
        // Prevent anonymous client from performing writes on protected tables.
        const protectedWriteTables = new Set(['integration_settings', 'hotel_settings', 'color_palettes', 'reservations']);
        if (protectedWriteTables.has(table) && method !== 'GET') {
          throw new Error(`Refusing to perform write to protected table "${table}" using anonymous client fallback. Use the edge function or service role.`);
        }

        if (method === 'POST') {
          // support JSON or form-encoded bodies, and DELETE tunnel
          let body: any = {};
          if (opts.body) {
            const s = String(opts.body);
            try { body = JSON.parse(s); } catch {
              try {
                const paramsBody = new URLSearchParams(s);
                if (paramsBody && Array.from(paramsBody.keys()).length > 0) {
                  body = Object.fromEntries(paramsBody.entries());
                }
              } catch {}
            }
          }

          if (body && (body._method === 'DELETE' || body._method === 'delete' || body.action === 'delete')) {
            const delId = body.id || params.id;
            if (!delId) throw new Error('missing id for delete');
            if (table === 'room_charges') {
              const { data: existing, error: exErr } = await (supabase as any).from('room_charges').select('*').eq('id', delId).maybeSingle();
              if (exErr) throw exErr;
              if (!existing) return { ok: false, error: 'not_found' } as any;
              const { error: delErr } = await (supabase as any).from('room_charges').delete().eq('id', delId);
              if (delErr) throw delErr;
              try {
                const { data: sumRes, error: sumErr } = await (supabase as any)
                  .from('room_charges')
                  .select('total')
                  .eq('reservation_id', existing.reservation_id);
                if (!sumErr) {
                  const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
                  await (supabase as any).from('reservations').update({ total_amount: sum }).eq('id', existing.reservation_id);
                }
              } catch {}
              return { ok: true };
            } else {
              const { error } = await (supabase as any).from(table).delete().eq('id', delId);
              if (error) throw error;
              return { ok: true };
            }
          }

          // Normal POST/INSERT operations
          if (table === 'room_charges') {
            const { data, error } = await (supabase as any).from('room_charges').insert(body).select();
            if (error) throw error;
            try {
              const rid = body.reservation_id;
              if (rid) {
                const { data: sumRes, error: sumErr } = await (supabase as any)
                  .from('room_charges')
                  .select('total')
                  .eq('reservation_id', rid);
                if (!sumErr) {
                  const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
                  await (supabase as any).from('reservations').update({ total_amount: sum }).eq('id', rid);
                }
              }
            } catch {}
            return { ok: true, data };
          }

          const { data, error } = await (supabase as any).from(table).insert(body).select();
          if (error) throw error;
          return { ok: true, data };
        }
        if (method === 'PUT') {
          const body = opts.body ? JSON.parse(String(opts.body)) : {};
          // Special-case upserts for hotel_settings and integration_settings
          if (table === 'hotel_settings') {
            const hotel_id = body.hotel_id || params.hotel_id;
            if (!hotel_id) throw new Error('hotel_id is required');
            const payload: any = { hotel_id };
            Object.keys(body || {}).forEach((k) => { if (k !== 'id' && k !== 'hotel_id') payload[k] = body[k]; });
            const { data, error } = await (supabase as any).from('hotel_settings').upsert(payload, { onConflict: 'hotel_id' }).select();
            if (error) throw error;
            return { ok: true, data: Array.isArray(data) ? data[0] : data };
          }
          if (table === 'integration_settings') {
            const hotel_id = body.hotel_id || params.hotel_id;
            const provider = body.provider || params.provider;
            if (!hotel_id || !provider) throw new Error('hotel_id and provider are required');
            const cfg = typeof body.config === 'string' ? (()=>{ try { return JSON.parse(body.config); } catch { return {}; } })() : (body.config || {});
            const payload: any = {
              hotel_id, provider,
              is_enabled: body.is_enabled === undefined ? false : !!body.is_enabled,
              secret_ref: typeof body.secret_ref === 'string' && body.secret_ref.trim() ? body.secret_ref.trim() : null,
              config: cfg,
            };
            const { data, error } = await (supabase as any).from('integration_settings').upsert(payload, { onConflict: 'hotel_id,provider' }).select();
            if (error) throw error;
            return { ok: true, data: Array.isArray(data) ? data[0] : data };
          }
          const id = body.id || params.id;
          if (!id) throw new Error('missing id for update');
          const update: any = { ...body };
          delete update.id;
          const { data, error } = await (supabase as any).from(table).update(update).eq('id', id).select();
          if (error) throw error;
          return { ok: true, data };
        }
        if (method === 'DELETE') {
          const id = params.id;
          if (!id) throw new Error('missing id for delete');
          if (table === 'room_charges') {
            const { data: existing, error: exErr } = await (supabase as any).from('room_charges').select('*').eq('id', id).maybeSingle();
            if (exErr) throw exErr;
            if (!existing) return { ok: false, error: 'not_found' } as any;
            const { error: delErr } = await (supabase as any).from('room_charges').delete().eq('id', id);
            if (delErr) throw delErr;
            try {
              const { data: sumRes, error: sumErr } = await (supabase as any)
                .from('room_charges')
                .select('total')
                .eq('reservation_id', existing.reservation_id);
              if (!sumErr) {
                const sum = (sumRes || []).reduce((acc: number, r: any) => acc + Number(r.total || 0), 0);
                await (supabase as any).from('reservations').update({ total_amount: sum }).eq('id', existing.reservation_id);
              }
            } catch {}
            return { ok: true };
          }
          const { error } = await (supabase as any).from(table).delete().eq('id', id);
          if (error) throw error;
          return { ok: true };
        }
      }
    } catch (fallbackErr) {
      console.error('fetchJson fallback error', fallbackErr instanceof Error ? fallbackErr : safeStringify(fallbackErr));
    }

    return { ok: false, error: primaryError instanceof Error ? primaryError.message : String(primaryError) };
  }

  const text = await res.text().catch(() => '');
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    const message = json?.error || json?.message || `HTTP ${res.status} ${res.statusText}`;
    try {
      const statusCode = res.status || 0;
      if (statusCode >= 500) {
        const { supabase } = await import('@/integrations/supabase/client');
        const u = new URL(usedUrl || urlsToTry[0] || path);
        const resource = u.pathname.replace(/^\//, '').replace(/\/functions\/v1\//, '').split('/')[0];
        const params = Object.fromEntries(u.searchParams.entries());
        const tableMap = new Set([
          'hotels','hotel-settings','integration-settings','room-types','rooms','products','reservations','payments','notifications','home-room-cards','charges','receipts','reviews','cash','color-palettes'
        ]);
        const resourceToTable: Record<string,string> = {
          'room-types': 'room_types',
          'home-room-cards': 'home_room_cards',
          'hotel-settings': 'hotel_settings',
          'integration-settings': 'integration_settings',
        'charges': 'room_charges',
        'cash': 'cash_movements',
        'color-palettes': 'color_palettes',
        };
        const table = resourceToTable[resource] || resource;
        if (table && tableMap.has(resource)) {
          let q:any = (supabase as any).from(table).select('*');
          Object.entries(params).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') q = q.eq(k, v); });
          const { data, error } = await q;
          if (!error) return { ok: true, data };
        }
      }
    } catch (fallbackErr) {
      console.error('fetchJson fallback-on-5xx error', fallbackErr instanceof Error ? fallbackErr : safeStringify(fallbackErr));
    }

    return { ok: false, error: String(message), status: res.status };
  }
  return json;
}

// Hotels
export const getHotels = async (params: { id?: string; slug?: string; domain?: string; is_active?: boolean } = {}) => {
  const search = new URLSearchParams();
  if (params.id) search.set('id', params.id);
  if (params.slug) search.set('slug', params.slug);
  if (params.domain) search.set('domain', params.domain);
  if (typeof params.is_active === 'boolean') search.set('is_active', params.is_active ? 'true' : 'false');
  const qs = search.toString() ? `?${search.toString()}` : '';
  return (await fetchJson(`/hotels${qs}`, { method: 'GET' })) as any;
};
export const createHotel = async (payload: any) => {
  return (await fetchJson('/hotels', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateHotel = async (payload: any) => {
  return (await fetchJson('/hotels', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteHotel = async (id: string) => {
  return (await fetchJson(`/hotels?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Hotel settings
export const getHotelSettings = async (hotel_id: string) => {
  try {
    const res = await fetchJson(`/hotel-settings?hotel_id=${encodeURIComponent(hotel_id)}`, { method: 'GET' }) as any;
    if (res && res.ok !== false) return res;
    // fallthrough to direct client fallback
  } catch (e:any) {
    console.warn('getHotelSettings fetchJson failed', e?.message || e);
  }
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const { data, error } = await (supabase as any).from('hotel_settings').select('*').eq('hotel_id', hotel_id).maybeSingle();
    if (error) return { ok: false, error: error.message } as any;
    return { ok: true, data } as any;
  } catch (e:any) {
    return { ok: false, error: String(e) } as any;
  }
};
export const upsertHotelSettings = async (payload: any) => {
  try {
    const res = await fetchJson('/hotel-settings', { method: 'PUT', body: JSON.stringify(payload) });
    if (!res || (typeof res === 'object' && 'ok' in res && (res as any).ok === false)) {
      const errMsg = (res as any)?.error ? String((res as any).error) : 'Edge upsert failed';
      throw new Error(errMsg);
    }
    return res as any;
  } catch (err) {
    console.warn('upsertHotelSettings via edge failed', err instanceof Error ? err.message : err);
  }

  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const normalized: Record<string, any> = { hotel_id: payload?.hotel_id };
    if (!normalized.hotel_id) throw new Error('hotel_id is required');

    const assignString = (key: string) => {
      if (!(key in payload)) return;
      const value = payload[key];
      if (typeof value === 'string') {
        const trimmed = value.trim();
        normalized[key] = trimmed ? trimmed : null;
      } else if (value === null) {
        normalized[key] = null;
      } else if (value !== undefined) {
        normalized[key] = value;
      }
    };

    ['logo_url', 'favicon_url', 'primary_color', 'secondary_color', 'contact_email', 'contact_phone', 'address', 'city', 'state', 'country'].forEach(assignString);

    if ('is_public' in payload) {
      normalized.is_public = !!payload.is_public;
    }

    const { data, error } = await (supabase as any)
      .from('hotel_settings')
      .upsert(normalized, { onConflict: 'hotel_id' })
      .select();
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, data: row } as any;
  } catch (fallbackErr) {
    console.error('upsertHotelSettings fallback failed', fallbackErr instanceof Error ? fallbackErr.message : fallbackErr);
    throw (fallbackErr instanceof Error ? fallbackErr : new Error(String(fallbackErr)));
  }
};
export const deleteHotelSettings = async (hotel_id: string) => {
  return (await fetchJson(`/hotel-settings?hotel_id=${encodeURIComponent(hotel_id)}`, { method: 'DELETE' })) as any;
};

// Integration settings
export const getIntegrationSettings = async (params: { hotel_id: string; provider?: string }) => {
  const search = new URLSearchParams();
  search.set('hotel_id', params.hotel_id);
  if (params.provider) search.set('provider', params.provider);
  const qs = `?${search.toString()}`;
  return (await fetchJson(`/integration-settings${qs}`, { method: 'GET' })) as any;
};
export const upsertIntegrationSetting = async (payload: any) => {
  return (await fetchJson('/integration-settings', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteIntegrationSetting = async (params: { id?: string; hotel_id?: string; provider?: string }) => {
  if (params.id) {
    return (await fetchJson(`/integration-settings?id=${encodeURIComponent(params.id)}`, { method: 'DELETE' })) as any;
  }
  const search = new URLSearchParams();
  if (params.hotel_id) search.set('hotel_id', params.hotel_id);
  if (params.provider) search.set('provider', params.provider);
  const qs = search.toString();
  if (!qs) {
    throw new Error('deleteIntegrationSetting requires id or hotel_id/provider');
  }
  return (await fetchJson(`/integration-settings?${qs}`, { method: 'DELETE' })) as any;
};

// Text strings (content editing): stored via edge function at /text-strings
export const getTextStrings = async (params: { hotel_id: string; locale?: string }) => {
  const search = new URLSearchParams();
  search.set('hotel_id', params.hotel_id);
  if (params.locale) search.set('locale', params.locale);
  const qs = `?${search.toString()}`;
  return (await fetchJson(`/text-strings${qs}`, { method: 'GET' })) as any;
};

export const upsertTextStrings = async (items: any[]) => {
  return (await fetchJson('/text-strings', { method: 'POST', body: JSON.stringify({ items }) })) as any;
};

export const deleteTextString = async (id: string) => {
  return (await fetchJson(`/text-strings?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Room Types
export const getRoomTypes = async (hotel_id?: string) => {
  const qs = hotel_id ? `?hotel_id=${encodeURIComponent(hotel_id)}` : '';
  return (await fetchJson(`/room-types${qs}`, { method: 'GET' })) as any;
};
export const getRoomType = async (id: string) => {
  return (await fetchJson(`/room-types?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createRoomType = async (payload: any) => {
  return (await fetchJson('/room-types', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateRoomType = async (payload: any) => {
  return (await fetchJson('/room-types', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteRoomType = async (id: string) => {
  return (await fetchJson(`/room-types?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Rooms
export const getRooms = async (opts: { hotel_id?: string; room_type_id?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.room_type_id) params.set('room_type_id', opts.room_type_id);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/rooms${qs}`, { method: 'GET' })) as any;
};
export const getRoom = async (id: string) => {
  return (await fetchJson(`/rooms?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createRoom = async (payload: any) => {
  return (await fetchJson('/rooms', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateRoom = async (payload: any) => {
  return (await fetchJson('/rooms', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteRoom = async (id: string) => {
  return (await fetchJson(`/rooms?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Products
export const getProducts = async (opts: { hotel_id?: string; category?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.category) params.set('category', opts.category);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/products${qs}`, { method: 'GET' })) as any;
};
export const getProduct = async (id: string) => {
  return (await fetchJson(`/products?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createProduct = async (payload: any) => {
  return (await fetchJson('/products', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateProduct = async (payload: any) => {
  return (await fetchJson('/products', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteProduct = async (id: string) => {
  return (await fetchJson(`/products?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Product Categories (optional table)
export const getProductCategories = async (opts: { hotel_id?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/product-categories${qs}`, { method: 'GET' })) as any;
};
export const createProductCategory = async (payload: any) => {
  return (await fetchJson('/product-categories', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateProductCategory = async (payload: any) => {
  return (await fetchJson('/product-categories', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteProductCategory = async (id: string) => {
  return (await fetchJson(`/product-categories?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Reservations
export const getReservations = async (hotel_id?: string) => {
  const qs = hotel_id ? `?hotel_id=${encodeURIComponent(hotel_id)}` : '';
  return (await fetchJson(`functions/v1/reservations${qs}`, { method: 'GET' })) as any;
};
export const getReservation = async (id: string) => {
  return (await fetchJson(`functions/v1/reservations?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createReservationFn = async (payload: any) => {
  // Explicitly target the edge function path to avoid CORS preflight hitting the root path
  return (await fetchJson('functions/v1/reservations', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateReservationFn = async (payload: any) => {
  return (await fetchJson('/reservations', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteReservationFn = async (id: string) => {
  return (await fetchJson(`/reservations?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Cash (Caixa)
export const getCashMovements = async (opts: { hotel_id: string; from?: string; to?: string; type?: 'in'|'out' } ) => {
  const params = new URLSearchParams();
  params.set('hotel_id', opts.hotel_id);
  if (opts.from) params.set('from', opts.from);
  if (opts.to) params.set('to', opts.to);
  if (opts.type) params.set('type', opts.type);
  const qs = `?${params.toString()}`;
  return (await fetchJson(`/cash${qs}`, { method: 'GET' })) as any;
};
export const createCashMovement = async (payload: { hotel_id: string; type: 'in'|'out'; amount: number; description?: string | null; reservation_id?: string | null; payment_id?: string | null }) => {
  return (await fetchJson('/cash', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const deleteCashMovement = async (id: string) => {
  return (await fetchJson(`/cash?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Checkin / Checkout
export const doCheckin = async (reservation_id: string, room_id?: string, clerk?: string) => {
  return (await fetchJson('/checkin', { method: 'POST', body: JSON.stringify({ reservation_id, action: 'checkin', room_id, clerk }) })) as any;
};
export const doCheckout = async (reservation_id: string, room_id?: string, clerk?: string) => {
  return (await fetchJson('/checkin', { method: 'POST', body: JSON.stringify({ reservation_id, action: 'checkout', room_id, clerk }) })) as any;
};

// Charges
export const getCharges = async (reservation_id?: string) => {
  const qs = reservation_id ? `?reservation_id=${encodeURIComponent(reservation_id)}` : '';
  return (await fetchJson(`/charges${qs}`, { method: 'GET' })) as any;
};
export const addCharge = async (payload: any) => {
  return (await fetchJson('/charges', { method: 'POST', body: JSON.stringify(payload) })) as any;
};

export const deleteCharge = async (id: string) => {
  // Use a form-encoded POST tunnel (_method=DELETE) to avoid DELETE preflight CORS issues
  const body = new URLSearchParams();
  body.set('_method', 'DELETE');
  body.set('id', id);
  return (await fetchJson('/charges', { method: 'POST', body: body.toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })) as any;
};

// Home Room Cards
export const getHomeRoomCards = async (opts: { published?: boolean } = {}) => {
  const params = new URLSearchParams();
  if (typeof opts.published === 'boolean') params.set('published', String(opts.published));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/home-room-cards${qs}`, { method: 'GET' })) as any;
};
export const getHomeRoomCard = async (id: string) => {
  return (await fetchJson(`/home-room-cards?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createHomeRoomCard = async (payload: any) => {
  return (await fetchJson('/home-room-cards', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateHomeRoomCard = async (payload: any) => {
  return (await fetchJson('/home-room-cards', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteHomeRoomCard = async (id: string) => {
  return (await fetchJson(`/home-room-cards?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Payments
export const getPayments = async (opts: { hotel_id?: string; reservation_id?: string; status?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.reservation_id) params.set('reservation_id', opts.reservation_id);
  if (opts.status) params.set('status', opts.status);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/payments${qs}`, { method: 'GET' })) as any;
};
export const getPayment = async (id: string) => {
  return (await fetchJson(`/payments?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createPayment = async (payload: any) => {
  return (await fetchJson('/payments', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updatePayment = async (payload: any) => {
  return (await fetchJson('/payments', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deletePayment = async (id: string) => {
  return (await fetchJson(`/payments?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Notifications
export const getNotifications = async (opts: { hotel_id?: string; reservation_id?: string; provider?: string; template?: string; status?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.reservation_id) params.set('reservation_id', opts.reservation_id);
  if (opts.provider) params.set('provider', opts.provider);
  if (opts.template) params.set('template', opts.template);
  if (opts.status) params.set('status', opts.status);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/notifications${qs}`, { method: 'GET' })) as any;
};
export const getNotification = async (id: string) => {
  return (await fetchJson(`/notifications?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createNotification = async (payload: any) => {
  return (await fetchJson('/notifications', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateNotification = async (payload: any) => {
  return (await fetchJson('/notifications', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteNotification = async (id: string) => {
  return (await fetchJson(`/notifications?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

export const getReviews = async (opts: ListReviewParams = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.status) params.set('status', opts.status);
  if (opts.user_id) params.set('user_id', opts.user_id);
  if (opts.reservation_id) params.set('reservation_id', opts.reservation_id);
  if (typeof opts.is_featured === 'boolean') params.set('is_featured', String(opts.is_featured));
  const qs = params.toString() ? `?${params.toString()}` : '';

  const res = await fetchJson(`/reviews${qs}`, { method: 'GET' }) as any;
  // if network/functions failed, try direct Supabase client as a fallback
  if (!res || (res && res.ok === false)) {
    try {
      const { supabase } = await import('@/integrations/supabase/client');
      let q: any = (supabase as any).from('reviews').select('*');
      if (opts.hotel_id) q = q.eq('hotel_id', opts.hotel_id);
      if (opts.status) q = q.eq('status', opts.status);
      if (opts.user_id) q = q.eq('user_id', opts.user_id);
      if (opts.reservation_id) q = q.eq('reservation_id', opts.reservation_id);
      if (typeof opts.is_featured === 'boolean') q = q.eq('is_featured', opts.is_featured);
      q = q.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
      const { data, error } = await q;
      if (error) throw error;
      return { ok: true, data } as { ok: boolean; data: Review[] | Review | null };
    } catch (e:any) {
      console.warn('getReviews fallback to supabase failed', e?.message || e);
      return res ?? null;
    }
  }

  return res as { ok: boolean; data: Review[] | Review | null } | null;
};
export const getReview = async (id: string) => {
  return (await fetchJson(`/reviews?id=${encodeURIComponent(id)}`, { method: 'GET' })) as { ok: boolean; data: Review | null } | null;
};
export const createReview = async (payload: CreateReviewInput) => {
  return (await fetchJson('/reviews', { method: 'POST', body: JSON.stringify(payload) })) as { ok: boolean; data: Review } | null;
};
export const updateReview = async (payload: UpdateReviewInput) => {
  return (await fetchJson('/reviews', { method: 'PUT', body: JSON.stringify(payload) })) as { ok: boolean; data: Review } | null;
};
export const deleteReview = async (id: string) => {
  return (await fetchJson(`/reviews?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as { ok: boolean } | null;
};

export type ColorPalette = {
  id: string;
  hotel_id: string;
  name: string;
  tokens: Record<string, string>;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export const getColorPalettes = async (opts: { hotel_id?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  const qs = params.toString() ? `?${params.toString()}` : '';
  try {
    const res = await fetchJson(`/color-palettes${qs}`, { method: 'GET' });
    if (res && (res as any).ok !== false) return res as any;
  } catch {}
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    let q:any = (supabase as any).from('color_palettes').select('*');
    if (opts.hotel_id) q = q.eq('hotel_id', opts.hotel_id);
    const { data, error } = await q.order('is_default', { ascending: false }).order('created_at', { ascending: true });
    if (error) return { ok: false, error: error.message } as any;
    return { ok: true, data } as any;
  } catch (e:any) {
    return { ok: false, error: String(e) } as any;
  }
};

export const createColorPalette = async (payload: { hotel_id: string; name: string; tokens: Record<string,string>; is_default?: boolean }) => {
  try {
    const res = await fetchJson('/color-palettes', { method: 'POST', body: JSON.stringify(payload) });
    if (res && (res as any).ok !== false) return res as any;
  } catch {}
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    if (payload.is_default) {
      await (supabase as any).from('color_palettes').update({ is_default: false }).eq('hotel_id', payload.hotel_id);
    }
    const { data, error } = await (supabase as any).from('color_palettes').insert(payload).select();
    if (error) return { ok: false, error: error.message } as any;
    return { ok: true, data } as any;
  } catch (e:any) {
    return { ok: false, error: String(e) } as any;
  }
};

export const updateColorPalette = async (payload: { id: string; hotel_id?: string; name?: string; tokens?: Record<string,string>; is_default?: boolean }) => {
  try {
    const res = await fetchJson('/color-palettes', { method: 'PUT', body: JSON.stringify(payload) });
    if (res && (res as any).ok !== false) return res as any;
  } catch {}
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    let hotelIdForDefault = payload.hotel_id;
    if (payload.is_default && !hotelIdForDefault) {
      const { data: row } = await (supabase as any).from('color_palettes').select('hotel_id').eq('id', payload.id).maybeSingle();
      hotelIdForDefault = row?.hotel_id || undefined;
    }
    if (payload.is_default && hotelIdForDefault) {
      await (supabase as any).from('color_palettes').update({ is_default: false }).eq('hotel_id', hotelIdForDefault);
    }
    const update: any = { ...payload };
    delete update.id;
    if (update.hotel_id === undefined) delete update.hotel_id;
    const { data, error } = await (supabase as any).from('color_palettes').update(update).eq('id', payload.id).select();
    if (error) return { ok: false, error: error.message } as any;
    return { ok: true, data } as any;
  } catch (e:any) {
    return { ok: false, error: String(e) } as any;
  }
};

export const deleteColorPalette = async (id: string) => {
  try {
    const res = await fetchJson(`/color-palettes?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res && (res as any).ok !== false) return res as any;
  } catch {}
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const { error } = await (supabase as any).from('color_palettes').delete().eq('id', id);
    if (error) return { ok: false, error: error.message } as any;
    return { ok: true } as any;
  } catch (e:any) {
    return { ok: false, error: String(e) } as any;
  }
};

export const seedDefaultPalettes = async (hotel_id: string) => {
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const { data: existing } = await (supabase as any).from('color_palettes').select('id').eq('hotel_id', hotel_id).limit(1);
    if (existing && existing.length > 0) {
      const { data, error } = await (supabase as any).from('color_palettes').select('*').eq('hotel_id', hotel_id).order('is_default', { ascending: false }).order('created_at', { ascending: true });
      if (error) return { ok: false, error: error.message } as any;
      return { ok: true, data } as any;
    }
    // insert defaults (mirror of edge)
    const defaults = (await import('@/lib/palettesDefaults')).getDefaultPalettes(hotel_id);
    const { data, error } = await (supabase as any).from('color_palettes').insert(defaults).select();
    if (error) return { ok: false, error: error.message } as any;
    return { ok: true, data } as any;
  } catch (e:any) {
    return { ok: false, error: String(e) } as any;
  }
};

export function isEdgeUnavailable() {
  return isEdgeMarkedUnavailable();
}

export default {
  // hotels
  getHotels, createHotel, updateHotel, deleteHotel,
  // hotel settings
  getHotelSettings, upsertHotelSettings, deleteHotelSettings,
  // integration settings
  getIntegrationSettings, upsertIntegrationSetting, deleteIntegrationSetting,
  // text strings (content editing)
  getTextStrings, upsertTextStrings, deleteTextString,
  // room-types
  getRoomTypes, getRoomType, createRoomType, updateRoomType, deleteRoomType,
  // rooms
  getRooms, getRoom, createRoom, updateRoom, deleteRoom,
  // products
  getProducts, getProduct, createProduct, updateProduct, deleteProduct,
  // product categories
  getProductCategories, createProductCategory, updateProductCategory, deleteProductCategory,
  // reservations
  getReservations, getReservation, createReservationFn, updateReservationFn, deleteReservationFn,
  // checkin
  doCheckin, doCheckout,
  // charges
  getCharges, addCharge, deleteCharge,
  // cash
  getCashMovements, createCashMovement, deleteCashMovement,
  // home room cards
  getHomeRoomCards, getHomeRoomCard, createHomeRoomCard, updateHomeRoomCard, deleteHomeRoomCard,
  // payments
  getPayments, getPayment, createPayment, updatePayment, deletePayment,
  // notifications
  getNotifications, getNotification, createNotification, updateNotification, deleteNotification,
  // reviews
  getReviews, getReview, createReview, updateReview, deleteReview,
  // color palettes
  getColorPalettes, createColorPalette, updateColorPalette, deleteColorPalette, seedDefaultPalettes,
};
