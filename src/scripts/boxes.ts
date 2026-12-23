// The detector. It throws out a few guesses, keeps the best box, names it, and shows what the model sees inside.
import { calm, pointer, type } from "./motion"; import { project, clamp, type Mark, type Rect, type Stage, type World } from "../film/stage";
type Found = Rect & { id: string; label: string; main?: boolean; dim?: boolean };
type Box = { el: HTMLElement; b: HTMLElement; r: Rect; v: Rect; t: Rect; label: string; age: number; gone: number; main: boolean };
const K = ["x", "y", "w", "h"] as const, STEP = [44, 44, 30, 22, 16, 11, 8, 5, 3, 0];
export function boxes(layer: HTMLElement, S: Stage) {
  const all = new Map<string, Box>(); let mainId = "", lens = 0, lx = 0, ly = 0;
  const make = (r: Rect): Box => { const el = document.createElement("div"); el.className = "mk fr"; const b = document.createElement("b"); el.append(b); layer.append(el); const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 }; return { el, b, r: calm ? { ...r } : { x: c.x - r.w * .72, y: c.y - r.h * .72, w: r.w * 1.44, h: r.h * 1.44 }, v: { x: 0, y: 0, w: 0, h: 0 }, t: { ...r }, label: "", age: 0, gone: 0, main: false }; };
  const guesses = (r: Rect) => { if (calm) return; for (let i = 0; i < 5; i++) { const g = document.createElement("i"); g.className = "guess"; layer.append(g); const q = () => (Math.random() - .5) * .5; g.animate([{ transform: `translate(${r.x + r.w * q()}px,${r.y + r.h * q()}px)`, width: `${r.w * (1 + q())}px`, height: `${r.h * (1 + q())}px`, opacity: .75 }, { transform: `translate(${r.x}px,${r.y}px)`, width: `${r.w}px`, height: `${r.h}px`, opacity: .5, offset: .8 }, { transform: `translate(${r.x}px,${r.y}px)`, width: `${r.w}px`, height: `${r.h}px`, opacity: 0 }], { duration: 420 + i * 60, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = () => g.remove(); } };
  return {
    clear() { for (const [, b] of all) b.el.remove(); all.clear(); S.box = null; mainId = ""; },
    /** `floor` is the first pixel the big box may use, so it never covers the text */
    update(w: World, key: string, dt: number, show: boolean, floor = 0, free = true) {
      const W = S.W, H = S.H; let list: Found[] = show ? (w.rects?.() ?? w.marks().flatMap((m: Mark) => { const r = project(m.pts, w.camera, W, H, m.pad ?? 0); return r && !m.dim ? [{ ...r, id: m.id, label: m.label, main: m.main }] : []; })) : [];
      // the pointer can point at something, or look around on its own
      const px = (pointer.x * .5 + .5) * W, py = (.5 - pointer.y * .5) * H, busy = free && show && performance.now() - pointer.at < 2200 && !pointer.text && px > floor; lens += ((busy ? 1 : 0) - lens) * Math.min(1, dt * 8);
      if (busy) { const hit = list.filter((r) => px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h).sort((a, b) => a.w * a.h - b.w * b.h)[0]; if (hit) list.forEach((r) => (r.main = r === hit)); else { const m = list.find((r) => r.main), s = Math.min(W * .2, H * .34); list.forEach((r) => (r.main = false)); lx = px - s * .62; ly = py - s * .5; list.push({ id: "lens", label: "looking around", x: lx, y: ly, w: s * 1.24, h: s, main: true }); void m; } }
      for (const r of list) if (r.main) { const x1 = Math.min(W - 10, r.x + r.w), y1 = Math.min(H - 10, r.y + r.h), x0 = Math.max(floor, 10, r.x), y0 = Math.max(10, r.y); r.x = x0; r.y = y0; r.w = Math.max(0, x1 - x0); r.h = Math.max(0, y1 - y0); }
      list = list.filter((r) => r.w > 14 && r.h > 14 && r.x < W && r.y < H && r.x + r.w > floor * .7 && r.y + r.h > 0 && (r.main || r.y > 78)); const seen = new Set<string>(); S.box = null;
      for (const r of list) { const id = key + r.id; seen.add(id); let o = all.get(id); if (!o) all.set(id, (o = make(r))); if (r.main && mainId !== id) { mainId = id; o.age = 0; o.b.dataset.n = "x"; o.label = ""; if (r.id !== "lens") guesses(r); } else o.age += dt; o.gone = 0; if (o.main !== !!r.main) { o.main = !!r.main; o.el.classList.toggle("mk--main", o.main); }
        // the box sits exactly on a target that moves. Only a new target, or a jump, goes through the spring with its little overshoot
        const n = r.id === "lens" ? 320 : 230, c = 25, d = Math.min(dt, .033), jump = r.id === "lens" || K.some((k) => Math.abs(r[k] - o.t[k]) > 8 + 1400 * d); if (!jump) for (const k of K) o.r[k] += r[k] - o.t[k]; o.t = { x: r.x, y: r.y, w: r.w, h: r.h }; for (let s = 0; s < 2; s++) for (const k of K) { o.v[k] += ((r[k] - o.r[k]) * n - o.v[k] * c) * d * .5; o.r[k] += o.v[k] * d * .5; } if (calm) o.r = { x: r.x, y: r.y, w: r.w, h: r.h }; if (o.label !== r.label) { const same = o.label.replace(/\d+/g, "") === r.label.replace(/\d+/g, ""); o.label = r.label; if (same) { o.b.dataset.n = "0"; o.b.textContent = r.label; } else type(o.b, r.label); }
        const e = o.el.style; e.transform = `translate(${o.r.x.toFixed(1)}px,${o.r.y.toFixed(1)}px)`; e.width = `${Math.max(0, o.r.w).toFixed(1)}px`; e.height = `${Math.max(0, o.r.h).toFixed(1)}px`; o.el.classList.toggle("mk--in", o.r.y < 26); o.el.classList.toggle("mk--end", o.r.x + o.b.offsetWidth > W - 8);
        if (r.main) S.box = { ...o.r, px: calm ? 0 : STEP[Math.min(STEP.length - 1, Math.floor(o.age / .055))], scan: calm ? 0 : clamp((o.age - .1) / 1.1) }; }
      for (const [id, o] of all) if (!seen.has(id)) { o.gone += dt; o.el.classList.add("mk--off"); if (o.gone > .25) { o.el.remove(); all.delete(id); if (mainId === id) mainId = ""; } } else o.el.classList.remove("mk--off");
    },
  };
}
