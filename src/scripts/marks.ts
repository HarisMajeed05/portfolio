// The boxes of the detector. They follow points of the 3D rooms, the page only moves them.
import type { World } from "../world/world";
type Box = { el: HTMLElement; tag: HTMLElement; x: number; y: number; w: number; h: number; seen: number; text: string; tw: number };
export function marker(layer: HTMLElement, W: World) {
  const cv = document.createElement("canvas"), g = cv.getContext("2d")!; cv.className = "sketch"; layer.prepend(cv); let dirty = false;
  /** skeletons and trails, on one flat canvas over the 3D picture */
  const sketch = (ok: (id: string) => [number, number] | null) => {
    const r = Math.min(devicePixelRatio, 1.5), w = Math.round(W.w * r), h = Math.round(W.h * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.setTransform(r, 0, 0, r, 0, 0); if (dirty) g.clearRect(0, 0, W.w, W.h); dirty = false; const u = Math.min(1.5, Math.max(.8, W.h / 900));
    for (const { l, m } of W.strokes()) { const lim = ok(l.def.id); if (!lim || !m.length) continue; dirty = true; g.save(); g.beginPath(); g.rect(Math.max(0, lim[0]), 0, Math.min(W.w, lim[1]) - Math.max(0, lim[0]), W.h); g.clip(); g.lineCap = g.lineJoin = "round"; const tone = W.see > 0 ? "#fff" : getComputedStyle(document.documentElement).getPropertyValue("--mark");
      for (const k of m) { const p = k.pts.map((q) => { const o = W.project(l, q); return [o.x, o.y]; }); g.strokeStyle = g.fillStyle = k.ink ? tone : k.dots && W.see > 0 ? "#3a1029" : "#fff8ec"; g.lineWidth = (k.w ?? 1.5) * u; g.setLineDash(k.dash ? [5 * u, 6 * u] : []);
        if (k.fade) for (let i = 1; i < p.length; i++) { g.globalAlpha = (i / p.length) ** 1.5 * .8; g.beginPath(); g.moveTo(p[i - 1][0], p[i - 1][1]); g.lineTo(p[i][0], p[i][1]); g.stroke(); } else { g.globalAlpha = .9; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
        g.setLineDash([]); if (k.dots) for (const [x, y] of p) { g.beginPath(); g.arc(x, y, (k.w ?? 1.5) * 1.5 * u, 0, 7); g.fill(); }
        if (k.text) { const [x, y] = p[1], a = Math.atan2(p[0][1] - y, p[0][0] - x), b = Math.atan2(p[2][1] - y, p[2][0] - x), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); g.lineWidth = 1.5 * u; g.beginPath(); g.arc(x, y, 17 * u, a, a + d, d < 0); g.stroke(); g.font = `600 ${Math.round(13 * u)}px "Familjen Grotesk Variable", sans-serif`; const t = g.measureText(k.text).width, q = a + d / 2 + Math.PI, X = x + Math.cos(q) * 26 * u - (Math.cos(q) < 0 ? t + 10 : 0), Y = y + Math.sin(q) * 20 * u; g.globalAlpha = 1; g.fillStyle = "#1a1113"; g.fillRect(X, Y - 11 * u, t + 10, 20 * u); g.fillStyle = "#fff8ec"; g.fillText(k.text, X + 5, Y + 4 * u); } }
      g.restore(); }
  };
  const pool = new Map<string, Box>(); let tick = 0;
  // the face mesh the detector draws on my photo
  let mesh: SVGSVGElement | null = null;
  return (dt: number, ok: (id: string) => [number, number] | null) => {
    sketch(ok);
    const roof = W.looks.length ? 88 : 30; tick++; for (const { l, m } of W.marks()) { const lim = ok(l.def.id); if (!lim) continue; for (const k of m) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of k.pts) { const q = W.project(l, p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } const pad = (k.pad ?? 8) * Math.min(1, W.h / 700 + .2); x0 -= pad; y0 -= pad; x1 += pad; y1 += pad; if (!(x1 > x0) || x0 < lim[0] - 4 || x1 > lim[1] + 4 || y1 < roof + 10 || y0 > W.h || x1 < 14 || x0 > W.w - 14 || (k.dim && ((x0 + x1) / 2 > W.w - 20 || (x0 + x1) / 2 < 20))) continue;
      const id = l.def.id + k.id; let b = pool.get(id); if (!b) { const el = document.createElement("div"), tag = document.createElement("span"), t = document.createElement("b"); el.className = "mk"; t.append(tag); el.append(t); layer.append(el); const g = 46; b = { el, tag, x: x0 - g, y: y0 - g, w: x1 - x0 + g * 2, h: y1 - y0 + g * 2, seen: 0, text: "", tw: 0 }; el.style.opacity = "0"; pool.set(id, b); }
      // boxes of a real detector shiver a little and always come a moment late
      const e = 1 - Math.exp(-(b.seen === tick - 1 ? 17 : 9) * dt); if (b.seen < tick - 12 || Math.abs(x0 - b.x) + Math.abs(y0 - b.y) > 260) { b.x = x0 - 40; b.y = y0 - 40; b.w = x1 - x0 + 80; b.h = y1 - y0 + 80; b.tag.parentElement!.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 420, delay: 130, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }); } b.x += (x0 - b.x) * e; b.y += (y0 - b.y) * e; b.w += (x1 - x0 - b.w) * e; b.h += (y1 - y0 - b.h) * e; b.seen = tick; const s = b.el.style; s.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`; s.width = b.w.toFixed(1) + "px"; s.height = b.h.toFixed(1) + "px"; s.opacity = "1"; if (b.text !== k.label) { b.tag.textContent = b.text = k.label; b.tw = b.tag.parentElement!.offsetWidth; } b.el.classList.toggle("dim", !!k.dim); b.el.classList.toggle("lit", !!l.def.dark || !!k.lit); b.tag.parentElement!.style.left = Math.max(8 - b.x, Math.min(0, W.w - 8 - b.tw - b.x)).toFixed(0) + "px"; b.el.classList.toggle("low", b.y < roof || !!k.low);
    } }
    const me = W.live.find((l) => l.ex?.mesh); if (me) { const lim = ok("me"), k = me.ex!.mesh!; if (!mesh) { layer.insertAdjacentHTML("beforeend", `<svg class="mesh" viewBox="0 0 1 1" preserveAspectRatio="none"><path class="mesh__face" d="${k.d}" vector-effect="non-scaling-stroke"/><path class="mesh__body" d="${k.line}" vector-effect="non-scaling-stroke"/></svg>`); mesh = layer.lastElementChild as SVGSVGElement; } const see = !!lim && me.age > 1.5; mesh.classList.toggle("on", see && !!k.on); mesh.style.visibility = see ? "" : "hidden"; if (see) { const a = W.project(me, k.a), x = a.x, y = a.y, b = W.project(me, k.b); mesh.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; mesh.style.width = (b.x - x).toFixed(1) + "px"; mesh.style.height = (b.y - y).toFixed(1) + "px"; } }
    for (const b of pool.values()) if (b.seen !== tick) b.el.style.opacity = "0";
  };
}
