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
