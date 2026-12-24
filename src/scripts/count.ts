// Counts visits without cookies and without a name. Only I can open the numbers. It is off as long as COUNTER in data.ts is empty.
import { COUNTER } from "../data";
const local = /^(localhost|127\.|192\.168\.)/.test(location.hostname), mine = () => { try { const q = new URLSearchParams(location.search); if (q.has("me")) localStorage.setItem("me", "1"); if (q.has("notme")) localStorage.removeItem("me"); return !!localStorage.getItem("me"); } catch { return false; } };
const send = (path: string, title: string, event = false) => { if (!COUNTER || local || navigator.webdriver) return; const q = new URLSearchParams({ p: path, t: title, r: event ? "" : document.referrer, s: `${screen.width},${screen.height},${devicePixelRatio}`, rnd: Math.random().toString(36).slice(2) }); if (event) q.set("e", "true"); const u = `https://${COUNTER}.goatcounter.com/count?${q}`; if (event && navigator.sendBeacon?.(u)) return; new Image().src = u; };
if (!mine()) {
  // a page that is only loaded in advance is not a visit
  const go = () => send(location.pathname, document.title); if (document.visibilityState === "visible") go(); else document.addEventListener("visibilitychange", go, { once: true });
  document.addEventListener("click", (e) => { const t = (e.target as HTMLElement).closest<HTMLElement>("a, button"); if (!t) return; const h = (t as HTMLAnchorElement).href ?? ""; const n = /\.pdf$/.test(h) ? "resume" : /linkedin\.com/.test(h) ? "linkedin" : /github\.com/.test(h) ? "github" : t.hasAttribute("data-copy") ? "copy-email" : /^mailto:/.test(h) ? "email" : t.hasAttribute("data-tour") ? "tour" : ""; if (n) send(n, n, true); });
}
