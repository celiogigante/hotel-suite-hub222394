import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isSandboxedIframe(): boolean {
  try {
    const fe = (window as any).frameElement as HTMLElement | null;
    if (!fe) return false;
    const s = fe.getAttribute('sandbox');
    return s !== null && !s.includes('allow-same-origin');
  } catch {
    return false;
  }
}

export function safeStringify(inp: any, maxLen = 1000): string {
  try {
    const seen = new WeakSet();
    const s = JSON.stringify(inp, function (_key, value) {
      if (value && typeof value === 'object') {
        if (seen.has(value)) return '[Circular]';
        seen.add(value);
      }
      if (typeof value === 'function') return value.toString();
      return value;
    });
    return s && s.length > maxLen ? s.slice(0, maxLen) + '…' : s;
  } catch (e) {
    try {
      return String(inp).slice(0, maxLen) + (String(inp).length > maxLen ? '…' : '');
    } catch {
      return 'Unknown error';
    }
  }
}

/**
 * A small wrapper around fetch with timeout and safer error handling.
 * Returns null on network failures or non-JSON responses when parseJson=false.
 */
export async function safeFetch(input: RequestInfo | URL, init?: RequestInit, timeout = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(input, { ...init, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (e) {
    clearTimeout(id);
    // Normalize the error to a TypeError similar to failed fetch so callers can handle it.
    throw e instanceof Error ? e : new Error('Network request failed');
  }
}
