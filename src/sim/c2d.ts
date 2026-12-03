// Small helpers for the 2D simulations: a canvas at the right pixel ratio, rounded boxes, text, easing.
import type { Ctx } from "./mount";

export const MONO = '"JetBrains Mono Variable", ui-monospace, Consolas, monospace';
export const SANS = '"Instrument Sans Variable", system-ui, sans-serif';
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const rgba = (hex: string, a: number) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function create2d(ctx: Ctx) {
  const g = ctx.canvas.getContext("2d")!;
  const api = {
    g,
    resize() {
      ctx.canvas.width = Math.round(ctx.w * ctx.dpr);
      ctx.canvas.height = Math.round(ctx.h * ctx.dpr);
      g.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0);
    },
    clear() {
      g.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0);
      g.clearRect(0, 0, ctx.w, ctx.h);
    },
    rr(x: number, y: number, w: number, h: number, r = 6) {
      const rr = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + rr, y);
      g.arcTo(x + w, y, x + w, y + h, rr);
      g.arcTo(x + w, y + h, x, y + h, rr);
      g.arcTo(x, y + h, x, y, rr);
      g.arcTo(x, y, x + w, y, rr);
      g.closePath();
    },
    text(s: string, x: number, y: number, o: { size?: number; color?: string; align?: CanvasTextAlign; mono?: boolean; weight?: number; base?: CanvasTextBaseline; rtl?: boolean } = {}) {
      g.font = `${o.weight ?? (o.mono ? 500 : 500)} ${o.size ?? 12}px ${o.mono ? MONO : SANS}`;
      g.fillStyle = o.color ?? "#e6e9e7";
      g.textAlign = o.align ?? "left";
      g.textBaseline = o.base ?? "alphabetic";
      g.direction = o.rtl ? "rtl" : "ltr";
      g.fillText(s, x, y);
      g.direction = "ltr";
    },
    // corner brackets, the box style used for detections
    bracket(x: number, y: number, w: number, h: number, color: string, len = 8, lw = 1.5) {
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.beginPath();
      const l = Math.min(len, w / 2, h / 2);
      g.moveTo(x, y + l); g.lineTo(x, y); g.lineTo(x + l, y);
      g.moveTo(x + w - l, y); g.lineTo(x + w, y); g.lineTo(x + w, y + l);
      g.moveTo(x + w, y + h - l); g.lineTo(x + w, y + h); g.lineTo(x + w - l, y + h);
      g.moveTo(x + l, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h - l);
      g.stroke();
    },
    tag(s: string, x: number, y: number, bg: string, fg = "#06120e") {
      g.font = `500 10px ${MONO}`;
      const w = g.measureText(s).width + 10;
      g.fillStyle = bg;
      g.fillRect(x, y - 15, w, 15);
      g.fillStyle = fg;
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.fillText(s, x + 5, y - 4);
      return w;
    },
  };
  api.resize();
  return api;
}
export type C2D = ReturnType<typeof create2d>;
