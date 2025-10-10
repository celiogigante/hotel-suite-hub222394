// Ensure FullStory namespace is set to avoid duplicate-inclusion warnings when multiple FS snippets load
try {
  if (typeof window !== 'undefined' && !(window as any)._fs_namespace) {
    (window as any)._fs_namespace = (window as any)._fs_namespace || 'FS_HOTEL';
  }
} catch (e) {
  // ignore
}

import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { I18nProvider } from "./i18n";

// Global defensive handlers for sandboxed/frame/3rd-party scripts (FullStory/Builder)
try {
  window.addEventListener('error', (ev) => {
    try {
      const msg = (ev && ev.message) || '';
      const filename = (ev && (ev as any).filename) || '';
      // Suppress noisy known warnings coming from embedded builder/fullstory scripts in sandboxed previews
      if (typeof msg === 'string' && (msg.includes('Failed to read the \'cookie\' property') || msg.includes('IFrame evaluation timeout') || msg.includes('FullStory namespace conflict'))) {
        // eslint-disable-next-line no-console
        console.debug('Suppressed known 3rd-party error:', msg);
        ev.preventDefault();
        return;
      }
      // Suppress FullStory-related network errors which are noisy in sandboxed previews
      if (typeof msg === 'string' && msg.includes('Failed to fetch')) {
        const stack = (ev && (ev as any).error && (ev as any).error.stack) || '';
        if (typeof filename === 'string' && filename.includes('fullstory')) {
          // eslint-disable-next-line no-console
          console.debug('Suppressed FullStory fetch error (by filename):', msg, filename);
          ev.preventDefault();
          return;
        }
        if (typeof stack === 'string' && stack.includes('edge.fullstory')) {
          // eslint-disable-next-line no-console
          console.debug('Suppressed FullStory fetch error (by stack):', msg);
          ev.preventDefault();
          return;
        }
      }
    } catch (e) {
      // noop
    }
  }, { capture: true });
} catch (e) {}

try {
  window.addEventListener('unhandledrejection', (ev: PromiseRejectionEvent) => {
    try {
      const reason = ev?.reason || '';
      const s = typeof reason === 'string' ? reason : (reason && reason.message) || '';
      if (typeof s === 'string' && (s.includes('IFrame evaluation timeout') || s.includes('Failed to fetch'))) {
        const stack = (reason && reason.stack) || '';
        if (typeof stack === 'string' && stack.includes('edge.fullstory')) {
          // eslint-disable-next-line no-console
          console.debug('Suppressed FullStory promise rejection:', s);
          ev.preventDefault();
          return;
        }
        if (s.includes('IFrame evaluation timeout')) {
          // eslint-disable-next-line no-console
          console.debug('Suppressed known promise rejection:', s);
          ev.preventDefault();
          return;
        }
      }
    } catch (e) {}
  }, { capture: true });
} catch (e) {}

createRoot(document.getElementById("root")!).render(
  <I18nProvider>
    <App />
  </I18nProvider>
);
