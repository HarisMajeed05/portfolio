// Runs every simulation on the page. Each .sim element is a viewport with stage buttons.
// A scene module is only fetched when its viewport scrolls into view, and it only updates while visible.
type RGB = [number, number, number];

export interface Ctx {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  dpr: number;
  reduced: boolean;
  compact: boolean;
  keepRead: boolean;
  stage: number;
  stages: number;
  pointer: { x: number; y: number; down: boolean; inside: boolean; capture: boolean };
  col: { sig: RGB; sigHex: string; warn: RGB; warnHex: string; text: RGB; textHex: string };
  log(msg: string, warn?: boolean): void;
  read(id: string, label: string, value: string, pct?: number, hot?: boolean): void;
  spark(id: string, label: string, v: number, lo: number, hi: number): void;
  label(id: string, x: number, y: number, text: string, cls?: string): void;
  action(id: string, text: string, fn: (on: boolean) => void, toggle?: boolean): void;
  onTheme(fn: () => void): void;
  go(stage: number): void;
}
export interface SimScene {
  update(dt: number, t: number): void;
  stage(i: number): void;
  resize?(): void;
  dispose?(): void;
  // seconds each stage stays up while it cycles on its own
  dwell?: number;
}
export type Factory = (ctx: Ctx, variant: string) => SimScene | Promise<SimScene>;

const modules = import.meta.glob<{ default: Factory }>("./scenes/*.ts");
const parse = (hex: string): RGB => {
  const h = hex.trim().replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

interface Inst {
  ctx: Ctx;
  scene: SimScene | null;
  visible: boolean;
  auto: boolean;
  clock: number;
  t: number;
  pending: number;
  seen: Set<string>;
  labels: Map<string, HTMLElement>;
}
const insts: Inst[] = [];
const themeListeners: (() => void)[] = [];

function readColours(ctx: Ctx) {
  const sig = css("--sp", "#ff9a3c");
  const warn = css("--warn", "#ff4d5e");
  ctx.col.sigHex = sig;
  ctx.col.warnHex = warn;
  ctx.col.textHex = "#f3efe8";
  const set = (a: RGB, b: RGB) => {
    a[0] = b[0];
    a[1] = b[1];
    a[2] = b[2];
  };
  set(ctx.col.sig, parse(sig));
  set(ctx.col.warn, parse(warn));
  set(ctx.col.text, parse("#f3efe8"));
}

function build(root: HTMLElement, reduced: boolean): Inst {
  const canvas = root.querySelector<HTMLCanvasElement>("canvas")!;
  const view = root.querySelector<HTMLElement>(".sim__view")!; let zoom = 1;
  const labelsEl = root.querySelector<HTMLElement>(".sim__labels")!;
  const readEl = root.querySelector<HTMLElement>(".sim__read")!;
  const logEl = root.querySelector<HTMLElement>(".sim__log");
  const actEl = root.querySelector<HTMLElement>(".sim__act")!;
  const descEl = root.querySelector<HTMLElement>(".sim__desc")!;
  const stageBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-stage]"));
  const reads = new Map<string, { row: HTMLElement; b: HTMLElement; u: HTMLElement | null; c: HTMLCanvasElement | null; hist: number[] }>();
  const labels = new Map<string, HTMLElement>();
  const seen = new Set<string>();
  const acts = new Map<string, HTMLButtonElement>();

  const ctx: Ctx = {
    root,
    canvas,
    w: 1,
    h: 1,
    dpr: 1,
    reduced,
    compact: root.classList.contains("sim--compact"),
    keepRead: false,
    stage: 0,
    stages: stageBtns.length,
    pointer: { x: 0, y: 0, down: false, inside: false, capture: false },
    col: { sig: [0.37, 0.94, 0.78], sigHex: "#ff9a3c", warn: [1, 0.42, 0.29], warnHex: "#ff4d5e", text: [0.9, 0.91, 0.9], textHex: "#f3efe8" },
    log(msg, warn = false) {
      if (!logEl) return;
      const d = document.createElement("div");
      if (warn) d.className = "w";
      const mark = document.createElement("b");
      mark.textContent = warn ? "!" : ">";
      d.append(mark, ` ${msg}`);
      logEl.append(d);
      while (logEl.children.length > 9) logEl.firstElementChild!.remove();
    },
    read(id, label, value, pct, hot = false) {
      let r = reads.get(id);
      if (!r) {
        const row = document.createElement("div");
        row.className = "rd";
        row.innerHTML = `<span>${label}</span><b></b>${pct === undefined ? "" : "<i><u></u></i>"}`;
        readEl.append(row);
        r = { row, b: row.querySelector("b")!, u: row.querySelector("u"), c: null, hist: [] };
        reads.set(id, r);
      }
      if (r.b.textContent !== value) r.b.textContent = value;
      if (r.u && pct !== undefined) r.u.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      r.row.classList.toggle("hot", hot);
    },
    spark(id, label, v, lo, hi) {
      let r = reads.get(id);
      if (!r) {
        const row = document.createElement("div");
        row.className = "rd";
        row.innerHTML = `<span>${label}</span><b></b><canvas width="260" height="34"></canvas>`;
        readEl.append(row);
        r = { row, b: row.querySelector("b")!, u: null, c: row.querySelector("canvas"), hist: [] };
        reads.set(id, r);
      }
      r.hist.push(v);
      if (r.hist.length > 130) r.hist.shift();
      r.b.textContent = v.toFixed(2);
      const g = r.c!.getContext("2d")!;
      g.clearRect(0, 0, 260, 34);
      g.strokeStyle = "rgba(255,247,239,0.14)";
      g.beginPath();
      g.moveTo(0, 17.5);
      g.lineTo(260, 17.5);
      g.stroke();
      g.strokeStyle = ctx.col.sigHex;
      g.lineWidth = 1.5;
      g.beginPath();
      r.hist.forEach((y, i) => {
        const px = (i / 129) * 260;
        const py = 31 - ((Math.max(lo, Math.min(hi, y)) - lo) / (hi - lo)) * 28;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      });
      g.stroke();
    },
    label(id, x, y, text, cls = "") {
      let el = labels.get(id);
      if (!el) {
        el = document.createElement("div");
        labelsEl.append(el);
        labels.set(id, el);
      }
      if (el.dataset.t !== text || el.dataset.c !== cls) {
        el.textContent = text;
        el.className = `lbl ${cls}`;
        el.dataset.t = text;
        el.dataset.c = cls;
      }
      el.style.display = "";
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      seen.add(id);
    },
    action(id, text, fn, toggle = false) {
      let b = acts.get(id);
      if (b) {
        b.textContent = text;
        return;
      }
      b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      if (toggle) b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        inst.auto = false;
        if (toggle) {
          const on = b!.getAttribute("aria-pressed") !== "true";
          b!.setAttribute("aria-pressed", String(on));
          fn(on);
        } else fn(true);
        inst.pending = 90;
      });
      actEl.append(b);
      acts.set(id, b);
    },
    onTheme(fn) {
      themeListeners.push(fn);
    },
    go(i) {
      setStage(i);
    },
  };
  readColours(ctx);

  const inst: Inst = { ctx, scene: null, visible: false, auto: !reduced, clock: 0, t: 0, pending: 120, seen, labels };

  function setStage(i: number, byUser = false) {
    if (byUser) inst.auto = false;
    ctx.stage = i;
    inst.clock = 0;
    inst.pending = 120;
    stageBtns.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    descEl.textContent = stageBtns[i]?.dataset.desc ?? "";
    // readouts belong to a stage, unless the scene keeps them running (the pendulum's plot)
    if (!ctx.keepRead) {
      reads.forEach((r) => r.row.remove());
      reads.clear();
    }
    inst.scene?.stage(i);
  }
  stageBtns.forEach((b, i) => b.addEventListener("click", () => setStage(i, true)));

  // pointer in canvas pixels, scenes read it
  const pm = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ctx.pointer.x = (e.clientX - r.left) / zoom;
    ctx.pointer.y = (e.clientY - r.top) / zoom;
    ctx.pointer.inside = true;
  };
  canvas.addEventListener("pointermove", pm);
  canvas.addEventListener("pointerdown", (e) => {
    pm(e);
    ctx.pointer.down = true;
    inst.auto = false;
  });
  addEventListener("pointerup", () => (ctx.pointer.down = false));
  canvas.addEventListener("pointerleave", () => (ctx.pointer.inside = false));

  const ro = new ResizeObserver(() => {
    const r = view.getBoundingClientRect();
    zoom = Math.min(1.5, Math.max(1, r.width / 640)); ctx.dpr = Math.min(devicePixelRatio || 1, 2) * zoom; labelsEl.style.transform = `scale(${zoom})`;
    ctx.w = Math.max(1, Math.round(r.width / zoom));
    ctx.h = Math.max(1, Math.round(r.height / zoom));
    if (!inst.scene) {
      canvas.width = ctx.w * ctx.dpr;
      canvas.height = ctx.h * ctx.dpr;
    }
    inst.scene?.resize?.();
    inst.pending = 60;
  });
  ro.observe(view);
  return inst;
}

async function start(inst: Inst, id: string) {
  const [name, variant = ""] = id.split(":");
  const load = modules[`./scenes/${name}.ts`];
  if (!load) return inst.ctx.root.classList.add("failed");
  try {
    const mod = await load();
    inst.scene = await mod.default(inst.ctx, variant);
    inst.scene.stage(inst.ctx.stage);
    inst.ctx.root.classList.add("live");
  } catch (e) {
    console.warn("simulation unavailable", e);
    inst.ctx.root.classList.add("failed");
  }
}

let raf = 0;
let last = 0;
function loop(now: number) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  for (const inst of insts) {
    if (!inst.visible || !inst.scene) continue;
    if (inst.ctx.reduced) {
      if (inst.pending <= 0) continue;
      inst.pending--;
    }
    inst.t += dt;
    inst.clock += dt;
    inst.seen.clear();
    inst.scene.update(inst.ctx.reduced ? 1 / 60 : dt, inst.t);
    for (const [k, el] of inst.labels) if (!inst.seen.has(k)) el.style.display = "none";
    const dwell = inst.scene.dwell ?? 7;
    if (inst.auto && inst.clock > dwell) {
      const next = (inst.ctx.stage + 1) % inst.ctx.stages;
      inst.ctx.go(next);
    }
  }
}

export function mountSims() {
  const roots = Array.from(document.querySelectorAll<HTMLElement>("[data-sim]"));
  if (!roots.length) return;
  const reduced = document.documentElement.classList.contains("calm");
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const inst = insts.find((i) => i.ctx.root === e.target)!;
        inst.visible = e.isIntersecting;
        if (e.isIntersecting && !inst.scene && !inst.ctx.root.classList.contains("failed") && !inst.ctx.root.dataset.loading) {
          inst.ctx.root.dataset.loading = "1";
          start(inst, inst.ctx.root.dataset.sim!);
        }
        if (e.isIntersecting) inst.pending = 60;
      }
    },
    { rootMargin: "200px 0px" }
  );
  for (const root of roots) {
    const inst = build(root, reduced);
    insts.push(inst);
    io.observe(root);
  }
  last = performance.now();
  raf = requestAnimationFrame(loop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  });
  // the theme switch recolours every simulation
  document.addEventListener("themechange", () => {
    for (const i of insts) {
      readColours(i.ctx);
      i.pending = 60;
    }
    themeListeners.forEach((f) => f());
  });
}
