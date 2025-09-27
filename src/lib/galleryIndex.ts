import { supabase } from '@/integrations/supabase/client';

export type GalleryIndexItem = {
  url: string;
  thumbnail?: string | null;
  filters: string[];
  in_gallery?: boolean;
  order?: number | null;
  description?: string | null;
  show_description?: boolean;
};

export type GalleryIndex = {
  version: 1;
  updated_at: string;
  filters: string[];
  items: Record<string, GalleryIndexItem>;
};

export const DEFAULT_FILTERS = [
  'quartos',
  'area externa',
  'area interna',
  'cafe da manha',
  'restaurante',
  'comodidades',
];

export const emptyIndex = (): GalleryIndex => ({
  version: 1,
  updated_at: new Date().toISOString(),
  filters: [...DEFAULT_FILTERS],
  items: {},
});

export const indexObjectPath = 'index.json';

export async function loadGalleryIndex(): Promise<GalleryIndex> {
  try {
    const { data, error } = await supabase.storage.from('gallery').download(indexObjectPath);
    if (error || !data) {
      // Only try network fetch if explicitly configured
      const configuredUrl = (import.meta as any)?.env?.VITE_GALLERY_INDEX_URL || (() => {
        try {
          const s = JSON.parse(localStorage.getItem('admin_settings') || '{}');
          return s?.galleryIndexUrl || null;
        } catch { return null; }
      })();
      if (configuredUrl) {
        try {
          const res = await fetch(String(configuredUrl), { cache: 'no-store', mode: 'cors' as RequestMode });
          if (res.ok) {
            const json = (await res.json()) as GalleryIndex;
            return normalizeIndex(json);
          }
        } catch {}
      }
      return emptyIndex();
    }
    const text = await data.text();
    const json = JSON.parse(text) as GalleryIndex;
    return normalizeIndex(json);
  } catch {
    return emptyIndex();
  }
}

export function normalizeIndex(idx: Partial<GalleryIndex> | null | undefined): GalleryIndex {
  const base = emptyIndex();
  if (!idx) return base;
  const filters = Array.isArray(idx.filters) ? dedupeStrings(idx.filters) : base.filters;
  const items: Record<string, GalleryIndexItem> = {};
  if (idx.items && typeof idx.items === 'object') {
    for (const [k, v] of Object.entries(idx.items)) {
      if (!v || typeof v !== 'object') continue;
      items[k] = {
        url: (v as any).url || '',
        thumbnail: (v as any).thumbnail ?? null,
        filters: Array.isArray((v as any).filters) ? dedupeStrings((v as any).filters) : [],
        in_gallery: (v as any).in_gallery === false ? false : true,
        order: typeof (v as any).order === 'number' ? (v as any).order : null,
        description: (v as any).description ?? null,
        show_description: (v as any).show_description === true ? true : false,
      };
    }
  }
  return {
    version: 1,
    updated_at: new Date().toISOString(),
    filters,
    items,
  };
}

export function dedupeStrings(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of arr.map((x) => x.trim()).filter(Boolean)) {
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

export function buildItemKey(provider: 'supabase' | 'imagekit' | 'unknown', name: string, url?: string | null): string {
  if (provider !== 'supabase' && url) return `url:${url}`;
  return `${provider}:${name}`;
}

export async function saveGalleryIndex(idx: GalleryIndex): Promise<void> {
  const payload = JSON.stringify({ ...idx, updated_at: new Date().toISOString() });
  const blob = new Blob([payload], { type: 'application/json' });
  const { error } = await supabase.storage.from('gallery').upload(indexObjectPath, blob, { upsert: true, cacheControl: '60' });
  if (error) throw error;
}

export function getFiltersWithCounts(idx: GalleryIndex): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const f of idx.filters) counts.set(f, 0);
  for (const it of Object.values(idx.items)) {
    if (it.in_gallery === false) continue;
    for (const f of it.filters || []) {
      if (!counts.has(f)) counts.set(f, 0);
      counts.set(f, (counts.get(f) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .filter(([, c]) => c > 0)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function filterItemsBySelected<T extends { url: string }>(
  items: T[],
  idx: GalleryIndex,
  selected: string[]
): T[] {
  const base = items.filter((it) => shouldShowInGallery(idx, it.url));
  if (!selected.length) return sortItemsByOrder(base, idx);
  const selectedSet = new Set(selected.map((s) => s.toLowerCase()));
  const filtered = base.filter((it) => {
    const meta = findMetaByUrl(idx, it.url);
    if (!meta) return false;
    const tags = (meta.filters || []).map((s) => s.toLowerCase());
    return tags.some((t) => selectedSet.has(t));
  });
  return sortItemsByOrder(filtered, idx);
}

export function shouldShowInGallery(idx: GalleryIndex, url: string): boolean {
  const meta = findMetaByUrl(idx, url);
  if (!meta) return true; // default visible unless explicitly hidden
  return meta.in_gallery !== false;
}

export function findMetaByUrl(idx: GalleryIndex, url: string): GalleryIndexItem | null {
  for (const v of Object.values(idx.items)) {
    if (v.url === url) return v;
  }
  return null;
}

export function sortItemsByOrder<T extends { url: string }>(items: T[], idx: GalleryIndex): T[] {
  return [...items].sort((a, b) => {
    const ma = findMetaByUrl(idx, a.url);
    const mb = findMetaByUrl(idx, b.url);
    const oa = (ma?.order ?? Number.MAX_SAFE_INTEGER) as number;
    const ob = (mb?.order ?? Number.MAX_SAFE_INTEGER) as number;
    if (oa !== ob) return oa - ob;
    return a.url.localeCompare(b.url);
  });
}
