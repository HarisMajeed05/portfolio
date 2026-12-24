// The pointer is a detector too. It locks onto whatever is under it: a button, a print, a teapot. The normal cursor stays, this only draws around things.
import { $$, root, still } from "./page"; import type { World } from "../world/world";
export function eye(W?: World) {
  if (still || !matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  const el = document.createElement("div"), tag = document.createElement("b"); el.className = "eye"; el.setAttribute("aria-hidden", "true"); el.append(tag); document.body.append(el);
  let px = -99, py = -99, over: Element | null = null, on = false, text = "", found = 0, n = 0; const b = { x: 0, y: 0, w: 0, h: 0 };
  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; if (!on) { b.x = e.clientX - 40; b.y = e.clientY - 40; b.w = b.h = 80; } px = e.clientX; py = e.clientY; over = e.target as Element; on = true; }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (on = false));
  return (dt: number) => {
    // things move under a pointer that rests, so look again now and then
    if (on && ++n % 8 === 0) over = document.elementFromPoint(px, py); let x = px - 13, y = py - 13, w = 26, h = 26, name = "", kind = "", show = on;
    const ui = on ? over?.closest<HTMLElement>("a, button, summary, .skills dd span") : null, page = !!over?.closest(".story, .paper, .next, .menu, .sim");
    if (ui) { const r = ui.getBoundingClientRect(), p = ui.closest(".prints") ? 6 : 7; x = r.left - p; y = r.top - p; w = r.width + p * 2; h = r.height + p * 2; kind = "ui"; }
    else if (page) show = false;
    else if (on && W) { const t = W.pick(px, py); if (t) { [x, y, w, h] = t.box; name = t.name; kind = t.mark ? "mark" : "thing"; if (!t.mark) found++; } else if (!found && scrollY < innerHeight * .5) name = "point at something"; }
    const lit = root.classList.contains("dim") || root.classList.contains("night") || root.classList.contains("seeing") || (page && !over?.closest(".paper")); if (text !== name) tag.textContent = text = name; el.dataset.k = kind; el.classList.toggle("lit", lit); el.classList.toggle("on", show && kind !== "mark"); el.classList.toggle("named", !!name); el.classList.toggle("under", y < 44);
    const e = 1 - Math.exp(-(kind ? 19 : 26) * dt); b.x += (x - b.x) * e; b.y += (y - b.y) * e; b.w += (w - b.w) * e; b.h += (h - b.h) * e; el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`; el.style.width = b.w.toFixed(1) + "px"; el.style.height = b.h.toFixed(1) + "px";
  };
}
/** a click on the building sends a scan from that point */
export const ping = (W: World) => { let x = 0, y = 0; addEventListener("pointerdown", (e) => { x = e.clientX; y = e.clientY; }, { passive: true }); document.addEventListener("click", (e) => { const t = e.target as Element; if (Math.hypot(e.clientX - x, e.clientY - y) > 6 || !e.detail || t.closest("a, button, summary, input, .story, .paper, .menu, .sim, .lab, .case__pad") || root.classList.contains("menu-on")) return; W.scan((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); }); void $$; };
