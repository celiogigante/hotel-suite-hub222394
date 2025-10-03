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

createRoot(document.getElementById("root")!).render(<App />);
