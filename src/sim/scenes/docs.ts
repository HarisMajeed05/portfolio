// Document field detection: a form page, the old three-model chain against one RF-DETR, then the OCR check.
// The boxes are an illustration on a made-up form. The readout numbers are my measured results.
import { create2d, clamp, ease, hash, lerp, rgba, MONO } from "../c2d";
import type { Factory } from "../mount";

type F = { k: string; x: number; y: number; w: number; h: number };
const T = (x: number, y: number, w: number, h = 0.045): F => ({ k: "text_field", x, y, w, h });
const FIELDS: F[] = [
  T(0.06, 0.185, 0.88),
  { k: "date_field", x: 0.06, y: 0.275, w: 0.4, h: 0.045 },
  T(0.54, 0.275, 0.4),
  T(0.06, 0.365, 0.88),
  { k: "checkbox", x: 0.06, y: 0.46, w: 0.03, h: 0.023 },
  { k: "checkbox", x: 0.3, y: 0.46, w: 0.03, h: 0.023 },
  { k: "checkbox", x: 0.54, y: 0.46, w: 0.03, h: 0.023 },
  ...[0.62, 0.69, 0.76].flatMap((y) => [T(0.06, y, 0.28, 0.04), T(0.36, y, 0.28, 0.04), T(0.66, y, 0.28, 0.04)]),
  { k: "signature", x: 0.06, y: 0.9, w: 0.5, h: 0.06 },
  { k: "date_field", x: 0.64, y: 0.9, w: 0.3, h: 0.045 },
];
const OLD_MISS = new Set([3, 7, 11, 15]);
const NEW_MISS = new Set([7, 13]);
const FP = { k: "text_field", x: 0.06, y: 1.1, w: 0.6, h: 0.03 };

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  let stage = 0;
  let t0 = 0;
  let time = 0;
  const sig = () => ctx.col.sigHex;
  const queries = Array.from({ length: 36 }, (_, i) => ({ x: hash(i) , y: hash(i + 40) * 1.3, tgt: i % FIELDS.length }));

  function layout() {
    const vertical = ctx.w / ctx.h < 1.05;
    if (!vertical) {
      const ph = ctx.h * 0.9;
      const pw = ph / 1.3;
      return { px: 24, py: (ctx.h - ph) / 2, pw, ph, sx: 24 + pw + 28, sy: 24, sw: ctx.w - (24 + pw + 28) - 24, sh: ctx.h - 48 };
    }
    const ph = ctx.h * 0.56;
    const pw = ph / 1.3;
    return { px: (ctx.w - pw) / 2, py: 44, pw, ph, sx: 16, sy: 44 + ph + 12, sw: ctx.w - 32, sh: ctx.h - (44 + ph + 12) - 12 };
  }

  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      const msg = ["annotating field geometry, type and role", "old chain: YOLO, FFDNet, geometry classifier", "one model: fine-tuned RF-DETR-Base", "OCR cross-check on the hard crops"][i];
      ctx.log(msg);
      if (i === 1) ctx.log("recall is the weak spot, 4 fields missed", true);
      if (i === 2) ctx.log("same page, fewer misses, one forward pass");
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      const L = layout();
      c.clear();

      // the page
      g.fillStyle = "#e3e7e5";
      c.rr(L.px, L.py, L.pw, L.ph, 6);
      g.fill();
      const X = (x: number) => L.px + x * L.pw;
      const Y = (y: number) => L.py + y * L.pw;
      g.fillStyle = "#1c2220";
      c.rr(X(0.06), Y(0.05), L.pw * 0.5, L.pw * 0.03, 2);
      g.fill();
      g.fillStyle = "#9aa3a0";
      for (const [y, w] of [[0.1, 0.8], [0.125, 0.55]] as const) {
        c.rr(X(0.06), Y(y), L.pw * w, L.pw * 0.012, 2);
        g.fill();
      }
      const labels: [number, number, number][] = [[0.16, 0.14, 0.012], [0.255, 0.12, 0.012], [0.255 + 0.0, 0.54, 0.012], [0.345, 0.1, 0.012], [0.435, 0.12, 0.012], [0.53, 0.2, 0.012]];
      g.fillStyle = "#7d8784";
      labels.forEach(([y, x, h], i) => {
        c.rr(X(i === 2 ? 0.54 : 0.06), Y(y), L.pw * (i === 2 ? 0.14 : x * 1.3), L.pw * h, 2);
        g.fill();
      });
      g.strokeStyle = "#b4bcb9";
      g.lineWidth = 1;
      for (const f of FIELDS) {
        if (f.k === "checkbox") c.rr(X(f.x), Y(f.y), L.pw * f.w * 0.62, L.pw * f.w * 0.62, 2);
        else if (f.k === "signature") {
          g.beginPath();
          g.moveTo(X(f.x), Y(f.y + f.h));
          g.lineTo(X(f.x + f.w), Y(f.y + f.h));
        } else c.rr(X(f.x), Y(f.y), L.pw * f.w, L.pw * f.h, 3);
        g.stroke();
      }
      // a few filled-in words, so the page reads as a real form
      g.fillStyle = "#4b5552";
      for (const [x, y, w] of [[0.08, 0.2, 0.3], [0.08, 0.29, 0.18], [0.56, 0.29, 0.22], [0.08, 0.38, 0.5]] as const) {
        c.rr(X(x), Y(y), L.pw * w, L.pw * 0.012, 2);
        g.fill();
      }
      g.strokeStyle = "#2d3633";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(X(0.1), Y(0.945));
      g.bezierCurveTo(X(0.16), Y(0.9), X(0.2), Y(0.97), X(0.26), Y(0.92));
      g.bezierCurveTo(X(0.3), Y(0.89), X(0.34), Y(0.95), X(0.4), Y(0.93));
      g.stroke();
      g.fillStyle = "#8a9390";
      c.rr(X(0.06), Y(1.2), L.pw * 0.5, L.pw * 0.01, 2);
      g.fill();

      const box = (f: F, col: string, label: string, dashed = false, a = 1) => {
        g.globalAlpha = a;
        if (dashed) {
          g.setLineDash([4, 3]);
          g.strokeStyle = col;
          g.lineWidth = 1.5;
          g.strokeRect(X(f.x) - 2, Y(f.y) - 2, L.pw * f.w + 4, L.pw * f.h + 4);
          g.setLineDash([]);
        } else c.bracket(X(f.x) - 2, Y(f.y) - 2, L.pw * f.w + 4, L.pw * f.h + 4, col, 6);
        // I put the tag to the right of the box so it never covers the line of text above the field
        const tx = X(f.x + f.w) + 6;
        if (label && L.pw > 260 && tx + 70 < X(1) + 8) c.tag(label, tx, Y(f.y) + (L.pw * f.h) / 2 + 8, col, col === ctx.col.warnHex ? "#1a0600" : "#06120e");
        g.globalAlpha = 1;
      };
      const conf = (i: number, lo: number) => (lo + hash(i + 7) * (0.99 - lo)).toFixed(2);

      let found = 0;
      let missed = 0;
      let fp = 0;
      if (stage === 0) {
        const n = Math.min(FIELDS.length, Math.floor(lt / 0.42));
        for (let i = 0; i < n; i++) box(FIELDS[i], sig(), i > n - 4 ? FIELDS[i].k : "");
        found = n;
        if (n < FIELDS.length) {
          const f = FIELDS[n];
          const k = (lt % 0.42) / 0.42;
          g.strokeStyle = sig();
          g.lineWidth = 1.5;
          g.strokeRect(X(f.x), Y(f.y), L.pw * f.w * ease(k), L.pw * f.h * ease(k));
          // the annotator's cursor
          const cx = X(f.x + f.w * ease(k)), cy = Y(f.y + f.h * ease(k));
          g.fillStyle = "#fff";
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + 9, cy + 4);
          g.lineTo(cx + 4, cy + 9);
          g.closePath();
          g.fill();
        }
      } else if (stage === 1) {
        FIELDS.forEach((f, i) => {
          const k = clamp((lt - i * 0.22) / 0.4);
          if (k <= 0) return;
          if (OLD_MISS.has(i)) {
            if (lt > 5) {
              box(f, ctx.col.warnHex, "missed", true, clamp((lt - 5) * 2));
              missed++;
            }
          } else {
            box(f, sig(), `${f.k} ${conf(i, 0.82)}`, false, k);
            found++;
          }
        });
        if (lt > 5.4) {
          box(FP as F, ctx.col.warnHex, "false positive", true, clamp((lt - 5.4) * 2));
          fp = 1;
        }
      } else if (stage === 2) {
        // 36 object queries drift in, then settle on the fields. This is how a set-prediction detector works.
        const settle = ease(clamp((lt - 0.4) / 1.8));
        queries.forEach((q, i) => {
          const f = FIELDS[q.tgt];
          const tx = f.x + f.w / 2, ty = f.y + f.h / 2;
          const wob = (1 - settle) * 0.03;
          const qx = lerp(q.x, tx, settle) + Math.sin(t * 2 + i) * wob;
          const qy = lerp(q.y, ty, settle) + Math.cos(t * 2.3 + i) * wob;
          g.fillStyle = rgba(sig(), 0.9 - settle * 0.6);
          g.beginPath();
          g.arc(X(qx), Y(qy), 2.2, 0, 7);
          g.fill();
        });
        if (lt > 2.2) {
          FIELDS.forEach((f, i) => {
            const k = clamp((lt - 2.2 - i * 0.08) / 0.3);
            if (k <= 0) return;
            if (NEW_MISS.has(i)) {
              if (lt > 4.6) {
                box(f, ctx.col.warnHex, "missed", true, clamp((lt - 4.6) * 2));
                missed++;
              }
            } else {
              box(f, sig(), `${f.k} ${conf(i, 0.88)}`, false, k);
              found++;
            }
          });
        }
      } else {
        FIELDS.forEach((f, i) => f.k === "checkbox" && box(f, sig(), "", false, 0.9));
        const foot = { k: "footer", x: 0.06, y: 1.185, w: 0.5, h: 0.03 };
        box(foot as F, sig(), "low-res footer");
      }

      // the side panel changes with the stage
      const sx = L.sx, sy = L.sy, sw = L.sw;
      if (sw > 140) {
        const card = (x: number, y: number, w: number, h: number, on = false) => {
          g.fillStyle = "rgba(255,255,255,0.03)";
          c.rr(x, y, w, h, 8);
          g.fill();
          g.strokeStyle = on ? sig() : "rgba(230,233,231,0.14)";
          g.lineWidth = 1;
          g.stroke();
        };
        if (stage === 0) {
          const kinds = ["text_field", "date_field", "checkbox", "signature"];
          kinds.forEach((k, i) => {
            const n = FIELDS.slice(0, found).filter((f) => f.k === k).length;
            card(sx, sy + 40 + i * 56, sw, 46);
            c.text(k, sx + 14, sy + 68 + i * 56, { mono: true, size: 12, color: "#e6e9e7" });
            c.text(String(n), sx + sw - 14, sy + 68 + i * 56, { mono: true, size: 14, color: sig(), align: "right" });
          });
          c.text("Training labels: geometry, type and role", sx, sy + 14, { mono: true, size: 10.5, color: "#7f8a86" });
        } else if (stage === 1 || stage === 2) {
          const names = stage === 1 ? ["YOLO", "FFDNet", "Geometry classifier"] : ["RF-DETR-Base"];
          const bw = Math.min(150, (sw - 28 * (names.length - 1)) / names.length);
          names.forEach((n, i) => {
            const bx = sx + i * (bw + 28);
            card(bx, sy + 20, bw, 54, true);
            // a long name breaks onto two lines so it always stays inside its box
            const parts = n.length * 7 > bw - 14 ? n.split(" ") : [n];
            parts.forEach((w, k) => c.text(w, bx + bw / 2, sy + 52 - (parts.length - 1) * 8 + k * 16, { mono: true, size: 11.5, align: "center" }));
            if (i < names.length - 1) {
              g.strokeStyle = sig();
              g.beginPath();
              g.moveTo(bx + bw, sy + 47);
              g.lineTo(bx + bw + 28, sy + 47);
              g.stroke();
              const k = (t * 0.9 + i * 0.3) % 1;
              g.fillStyle = sig();
              g.beginPath();
              g.arc(bx + bw + k * 28, sy + 47, 2.5, 0, 7);
              g.fill();
            }
          });
          c.text(stage === 1 ? "three models, three hand-offs, errors stack" : "one forward pass, no hand-offs", sx, sy + 98, { mono: true, size: 10.5, color: "#7f8a86" });
        } else {
          const ocr = [
            { n: "Tesseract", a: ["[ ] Yes  ->  O Yes", "Gonfidentiai, p. 2 of 3"], bad: true },
            { n: "DocTR", a: ["[x] Yes  ->  [x] Yes", "Confidential, page 2 of 3"], bad: false },
          ];
          const ch = Math.min(120, (L.sh - 20) / 2);
          ocr.forEach((o, i) => {
            const y = sy + i * (ch + 14);
            card(sx, y, sw, ch, !o.bad);
            c.text(o.n, sx + 14, y + 24, { mono: true, size: 11, color: o.bad ? ctx.col.warnHex : sig() });
            o.a.forEach((s, k) => {
              const shown = s.slice(0, Math.floor(clamp((lt - 0.6 - i * 0.4 - k * 0.5) / 0.9) * s.length));
              c.text(shown, sx + 14, y + 52 + k * 24, { mono: true, size: 12 });
            });
          });
        }
      }

      // readouts
      if (stage === 0) {
        ctx.read("n", "Fields annotated", `${found} / ${FIELDS.length}`, (found / FIELDS.length) * 100);
        ctx.read("c", "Classes", "text, date, checkbox, signature");
      } else if (stage === 1) {
        ctx.read("p", "Precision", "0.9394", 93.94);
        ctx.read("r", "Recall", "0.7875", 78.75, true);
        ctx.read("f", "F1", "0.8568", 85.68);
        ctx.read("m", "Missed here", String(missed), undefined, missed > 0);
      } else if (stage === 2) {
        ctx.read("p", "Precision", "0.9335", 93.35);
        ctx.read("r", "Recall", "0.8496", 84.96);
        ctx.read("f", "F1", "0.8896", 88.96);
        ctx.read("m", "Missed here", String(missed), undefined, missed > 0);
      } else {
        ctx.read("t", "Tesseract on this crop", "2 errors", undefined, true);
        ctx.read("d", "DocTR on this crop", "0 errors");
      }
    },
  };
};
export default make;
