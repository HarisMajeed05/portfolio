// Motion for the whole site: boot log, smooth scroll, reveals, theme switch, the ruler and the sims.
// One signature curve is used for panels and big moves, expo-out for text, quick curves for hover.
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";
import type { Scene } from "./scene";

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
CustomEase.create("sig", ".62,.05,.01,.99");

const html = document.documentElement;
const base = import.meta.env.BASE_URL.replace(/\/$/, "") + "/";
const reduced = html.classList.contains("reduced");
const seen = html.classList.contains("seen");
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends HTMLElement>(s: string) => gsap.utils.toArray<T>(s);
const home = !!$("#top");

// smooth scroll, driven by the GSAP ticker so scroll triggers and the scene share one clock
const lenis = reduced ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
lenis?.on("scroll", ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);
lenis?.stop();

// ---- colour scheme: the switch only changes CSS variables, the scenes read them back
const THEME_NAMES: Record<string, string> = { depth: "Depth", signal: "Signal", thermal: "Thermal", amber: "Amber", daylight: "Daylight" };
const hex = (v: string): number[] => {
  const h = v.trim().replace("#", "");
  const n = parseInt(h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
let scene: Scene | null = null;
function applyTheme(id: string, announce = false) {
  html.dataset.theme = id;
  try {
    localStorage.setItem("theme", id);
  } catch {}
  const cs = getComputedStyle(html);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cs.getPropertyValue("--bg").trim());
  scene?.setColors(hex(cs.getPropertyValue("--text")), hex(cs.getPropertyValue("--sig")));
  $$("[data-theme-id]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeId === id)));
  document.dispatchEvent(new Event("themechange"));
  if (announce) toast(`Colour scheme: ${THEME_NAMES[id] ?? id}`);
}
const toastEl = $("#toast")!;
let toastT = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastT);
  toastT = window.setTimeout(() => toastEl.classList.remove("show"), 1800);
}
const themes = $("#themes")!;
const themeBtn = $("#themebtn")!;
const setThemes = (open: boolean) => {
  themes.classList.toggle("open", open);
  themeBtn.setAttribute("aria-expanded", String(open));
};
themeBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  setThemes(!themes.classList.contains("open"));
});
themes.addEventListener("click", (e) => e.stopPropagation());
addEventListener("click", () => setThemes(false));
addEventListener("keydown", (e) => e.key === "Escape" && setThemes(false));
$$("[data-theme-id]").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.themeId!, true)));
applyTheme(html.dataset.theme || "depth");

// ---- 3D portrait scene, loaded as its own chunk so the text paints first
const canvas = $<HTMLCanvasElement>("#gl");
const sceneReady = canvas
  ? import("./scene")
      .then((m) => m.createScene(canvas, base))
      .catch(() => null)
      .then((s) => {
        scene = s;
        if (s) applyTheme(html.dataset.theme || "depth");
        return s;
      })
  : Promise.resolve(null);

// ---- hero name: split into letters that rise out of a mask
const nameEls = $$("#name span");
const nameChars = nameEls.flatMap((s) => SplitText.create(s, { type: "chars", mask: "chars" }).chars);
gsap.set(nameChars, { yPercent: 118 });
html.classList.add("ready");

let trackOn = false;
const track = $("#track");
function intro() {
  const tl = gsap.timeline();
  if (scene) html.classList.add("gl-ready");
  if (reduced) {
    gsap.set(nameChars, { yPercent: 0 });
    if (scene) scene.intro.v = 1;
    trackOn = true;
    if (track) track.style.opacity = "1";
    return tl;
  }
  tl.to(nameChars, { yPercent: 0, duration: 1.3, ease: "expo.out", stagger: 0.035 }, 0)
    .fromTo("#bar", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: "expo.out" }, 0.15)
    .fromTo(".hero [data-r]", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 1, ease: "expo.out", stagger: 0.09 }, 0.5);
  if (scene) {
    tl.fromTo(scene.intro, { v: 0 }, { v: 1, duration: 2.6, ease: "power2.out" }, 0);
    tl.to("#track", { opacity: 1, duration: 0.6, ease: "power2.out", onStart: () => (trackOn = true) }, 1.9);
  }
  tl.add(() => lenis?.start(), 0.6);
  return tl;
}

// ---- loader: a 3D network that builds up while the real work happens (fonts, scene chunk, portrait)
const loader = $("#loader");
async function boot() {
  const t0 = performance.now();
  if (!loader || seen || reduced) {
    await Promise.race([sceneReady, new Promise((r) => setTimeout(r, 2500))]);
    wireScene();
    intro();
    return;
  }
  const cs0 = getComputedStyle(html);
  const l3 = await import("./loader3d").then((m) => m.createLoader3D($<HTMLCanvasElement>("#l-gl")!, hex(cs0.getPropertyValue("--text")), hex(cs0.getPropertyValue("--sig")))).catch(() => null);
  if (l3) addEventListener("pointermove", (e) => l3.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)), { passive: true });
  if (l3) addEventListener("resize", l3.resize);
  if (l3) addEventListener("pointerdown", l3.click);
  const pct = $("#l-pct")!;
  const bar = $("#loader .l-bar i")!;
  const lines = $$("#loader .l-log div");
  let fonts = false;
  let done = false;
  document.fonts.ready.then(() => (fonts = true));
  sceneReady.then(() => (done = true));
  let shown = 0;
  let lit = 0;
  await new Promise<void>((resolve) => {
    const step = () => {
      const time = Math.min(1, (performance.now() - t0) / 2600);
      const target = (fonts ? 20 : 0) + (done ? 60 : 0) + time * 20;
      shown = Math.min(100, shown + Math.max(0.15, (target - shown) * 0.1));
      pct.textContent = String(Math.round(shown)).padStart(3, "0");
      gsap.set(bar, { scaleX: shown / 100 });
      if (l3) l3.state.p = shown / 100;
      // each log line shows once its share of the work is in
      while (lit < lines.length && shown >= (lit / lines.length) * 96) {
        gsap.to(lines[lit], { opacity: 1, y: 0, duration: 0.5, ease: "expo.out" });
        lit++;
      }
      if (shown >= 99.4 || (performance.now() - t0 > 6000 && fonts)) resolve();
      else requestAnimationFrame(step);
    };
    step();
  });
  pct.textContent = "100";
  gsap.set(bar, { scaleX: 1 });
  gsap.set(lines, { opacity: 1, y: 0 });
  wireScene();
  const tl = gsap.timeline({
    onComplete: () => {
      l3?.dispose();
      loader.remove();
      try {
        sessionStorage.setItem("seen", "1");
      } catch {}
    },
  });
  if (l3) {
    l3.state.p = 1;
    tl.to(l3.state, { zoom: 1, duration: 1.2, ease: "power2.in" }, 0.15).to("#l-gl", { opacity: 0, duration: 0.45, ease: "power1.in" }, 0.85);
  }
  tl.to("#loader .l-top, #loader .l-log, #loader .l-bar", { opacity: 0, duration: 0.35, ease: "power2.out" }, 0.25)
    .to("#loader .l-pct", { yPercent: -30, opacity: 0, duration: 0.7, ease: "sig" }, 0.2)
    .to(loader, { clipPath: "inset(0 0 100% 0)", duration: 1.05, ease: "sig" }, 0.45)
    .add(intro, 0.85);
}

// ---- scene wiring: scroll state, covered check, pointer, tracking box
const covers: [number, number][] = [];
function measureCovers() {
  covers.length = 0;
  $$(".sec--alt").forEach((el) => covers.push([el.offsetTop, el.offsetTop + el.offsetHeight]));
}
ScrollTrigger.addEventListener("refresh", measureCovers);

let wired = false;
function wireScene() {
  if (wired || !scene || !home) return;
  wired = true;
  const s = scene;
  let a = 0;
  let b = 0;
  ScrollTrigger.create({ trigger: "#brief", start: "top bottom", end: "top 15%", onUpdate: (t) => ((a = t.progress), (s.state.v = a + b)) });
  ScrollTrigger.create({ trigger: "#experience", start: "top bottom", end: "top 20%", onUpdate: (t) => ((b = t.progress), (s.state.v = a + b)) });
  addEventListener("pointermove", (e) => s.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)), { passive: true });
  // a click on the picture sends a ring through it, clicks on links and buttons are left alone
  addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("a, button, input, .sim")) return;
    s.burst((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  });
  addEventListener("resize", () => s.resize());
}

// the box that follows my face: eased toward the projected head, with a little tracker jitter
const box = { x: 0, y: 0, w: 0, h: 0, init: false };
function updateTrack(t: number) {
  if (!scene || !trackOn || !track) return;
  const y = lenis ? lenis.scroll : scrollY;
  const fade = Math.max(0, 1 - scene.state.v * 5) * Math.max(0, 1 - y / (innerHeight * 0.7)) * (innerWidth > 1100 ? 1 : 0);
  track.style.opacity = String(fade);
  if (fade <= 0.01) return;
  const h = scene.head();
  const jx = Math.sin(t * 2.7) * 1.6;
  const jy = Math.cos(t * 3.3) * 1.4;
  if (!box.init) Object.assign(box, { x: h.x, y: h.y, w: h.w, h: h.h, init: true });
  box.x += (h.x + jx - box.x) * 0.16;
  box.y += (h.y + jy - box.y) * 0.16;
  box.w += (h.w - box.w) * 0.16;
  box.h += (h.h - box.h) * 0.16;
  track.style.width = `${box.w}px`;
  track.style.height = `${box.h}px`;
  track.style.transform = `translate3d(${box.x}px, ${box.y}px, 0)`;
}

// ---- the ruler: ticks for each section and a marker that follows the scroll
const ruler = $("#ruler")!;
const mark = $("#rmark")!;
const secs = $$("[data-sec]");
const rLinks: HTMLAnchorElement[] = [];
secs.forEach((s) => {
  const a = document.createElement("a");
  a.href = `#${s.id}`;
  a.textContent = s.dataset.sec!;
  ruler.append(a);
  rLinks.push(a);
});
let rTop = 16;
let rH = 1;
function layoutRuler() {
  const r = ruler.getBoundingClientRect();
  rTop = 16;
  rH = Math.max(1, r.height - 16 - 24);
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  secs.forEach((s, i) => (rLinks[i].style.top = `${rTop + (Math.min(s.offsetTop, max) / max) * rH}px`));
}
ScrollTrigger.addEventListener("refresh", layoutRuler);

let still = 0;
let stillState = -1;
const bar = $("#bar")!;
gsap.ticker.add((time) => {
  lenis?.raf(time * 1000);
  const y = lenis ? lenis.scroll : scrollY;
  bar.classList.toggle("on", y > 40);
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  mark.style.transform = `translate3d(0, ${(Math.min(1, y / max) * rH).toFixed(1)}px, 0)`;
  if (!scene) return;
  // under reduced motion I only redraw when the scroll state changes, nothing idles
  if (reduced) {
    if (scene.state.v === stillState && still > 3) return;
    still = scene.state.v === stillState ? still + 1 : 0;
    stillState = scene.state.v;
  }
  scene.setCovered(covers.some(([from, to]) => y >= from && y + innerHeight <= to));
  scene.setVelocity(lenis ? Math.max(-1, Math.min(1, lenis.velocity / 70)) : 0);
  scene.frame(time);
  updateTrack(time);
});

// ---- reveals
if (!reduced) {
  $$("[data-r]").forEach((el) => {
    if (el.closest(".hero")) return;
    if (el.dataset.r === "lines") {
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit(self) {
          gsap.set(el, { opacity: 1 });
          return gsap.from(self.lines, { yPercent: 112, duration: 1.15, ease: "expo.out", stagger: 0.07, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
        },
      });
    } else {
      gsap.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 91%", once: true } });
    }
  });

  // numbers count up when they come into view
  $$("[data-count]").forEach((el) => {
    const d = el.dataset;
    const dec = Number(d.dec);
    const o = { v: Number(d.from) };
    const write = () => (el.textContent = `${d.pre}${o.v.toFixed(dec)}${d.suf}`);
    gsap.to(o, { v: Number(d.to), duration: 1.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true }, onStart: write, onUpdate: write });
  });
  // the sparklines in the metric cards draw themselves
  $$("[data-draw]").forEach((el) => {
    gsap.fromTo(el, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, ease: "sig", scrollTrigger: { trigger: el, start: "top 92%", once: true } });
  });
}

// ---- project filter
const rows = $$("#index .row");
$$("[data-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const g = btn.dataset.filter;
    $$("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    const shown: HTMLElement[] = [];
    rows.forEach((r) => {
      const on = g === "all" || r.dataset.group === g;
      r.hidden = !on;
      if (on) shown.push(r);
    });
    if (!reduced) gsap.fromTo(shown, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: "expo.out", stagger: 0.025 });
    ScrollTrigger.refresh();
  });
});

// ---- nav: smooth anchors, active section, phone menu
const menu = bar.querySelector<HTMLButtonElement>(".menu")!;
const closeMenu = () => {
  bar.classList.remove("open");
  menu.setAttribute("aria-expanded", "false");
  menu.textContent = "Menu";
  lenis?.start();
};
menu.addEventListener("click", () => {
  const open = bar.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = open ? "Close" : "Menu";
  open ? lenis?.stop() : lenis?.start();
});
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href")!.slice(1);
    const target = id === "top" ? 0 : document.getElementById(id);
    if (target === null) return;
    e.preventDefault();
    closeMenu();
    if (lenis) lenis.scrollTo(target as any, { duration: 1.5, easing: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)) });
    else (target === 0 ? scrollTo({ top: 0 }) : (target as HTMLElement).scrollIntoView());
  });
});
const navLinks = $$<HTMLAnchorElement>(".nav a");
["work", "experience", "stack", "contact"].forEach((id, i) => {
  if (!document.getElementById(id)) return;
  ScrollTrigger.create({
    trigger: `#${id}`,
    start: "top 55%",
    end: "bottom 55%",
    onToggle: (s) => {
      navLinks[i]?.classList.toggle("cur", s.isActive);
      rLinks.find((l) => l.getAttribute("href") === `#${id}`)?.classList.toggle("cur", s.isActive);
    },
  });
});

// ---- detection box: the pointer draws a bracket box around whatever it can click
const snap = $("#snap")!;
if (!reduced && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  let on: HTMLElement | null = null;
  const place = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const pad = 6;
    snap.style.width = `${r.width + pad * 2}px`;
    snap.style.height = `${r.height + pad * 2}px`;
    snap.style.transform = `translate3d(${r.left - pad}px, ${r.top - pad}px, 0)`;
  };
  document.addEventListener("pointerover", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("a:not(.row a):not(.skip), .tool, .metric, .themebtn");
    if (el === on) return;
    on = el;
    if (!el) return snap.classList.remove("on");
    if (!snap.classList.contains("on")) {
      snap.style.transition = "none";
      place(el);
      void snap.offsetWidth;
      snap.style.transition = "";
    } else place(el);
    snap.classList.add("on");
  });
  addEventListener("scroll", () => on && snap.classList.remove("on"), { passive: true });
}

// ---- magnetic buttons, fine pointers only
if (!reduced && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  $$("[data-mag]").forEach((el) => {
    const qx = gsap.quickTo(el, "x", { duration: 0.7, ease: "elastic.out(1, 0.45)" });
    const qy = gsap.quickTo(el, "y", { duration: 0.7, ease: "elastic.out(1, 0.45)" });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      qx((e.clientX - (r.left + r.width / 2)) * 0.3);
      qy((e.clientY - (r.top + r.height / 2)) * 0.3);
    });
    el.addEventListener("pointerleave", () => (qx(0), qy(0)));
  });
}

// ---- simulations: their code loads as separate chunks, only when a viewport is near the screen
import("../sim/mount").then((m) => m.mountSims());

document.fonts.ready.then(() => ScrollTrigger.refresh());
measureCovers();
boot();
