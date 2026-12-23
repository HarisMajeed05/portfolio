// YOLO training: losses fall, mAP climbs, checkpoints are written, Ctrl+C stops it and it resumes from the last one.
// The curves are a model of a typical run, not a log of mine. The 0.99 mAP@50 in the readout is my measured result.
import { create2d, clamp, ease, hash, lerp, rgba, MONO } from "../c2d";
import type { Factory } from "../mount";

const EPOCHS = 100;
const loss = (e: number, k: number) => 0.18 * k + 1.5 * k * Math.exp(-e / 17) + (hash(e * 3 + k * 9) - 0.5) * 0.05 * Math.exp(-e / 60);
const map = (e: number) => 0.99 * (1 - Math.exp(-e / 15)) + (hash(e + 90) - 0.5) * 0.012 * Math.exp(-e / 50);

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  let epoch = 0;
  let stage = 0;
  let t0 = 0;
  let time = 0;
  let paused = false;
  let pauseUntil = 0;
  let stopped = false;
  let flash = 0;
  const saves: number[] = [];

  const stop = () => {
    if (paused) {
      paused = false;
      ctx.log(`resuming from last.pt at epoch ${Math.floor(epoch)}`);
    } else {
      paused = true;
      ctx.log("^C  KeyboardInterrupt, last.pt written", true);
    }
  };
  ctx.action("stop", "Ctrl+C / resume", stop);

  return {
    dwell: 10,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      stopped = false;
      paused = false;
      if (i === 0) {
        epoch = 0;
        saves.length = 0;
        ctx.log("yolo train data=coins.yaml model=yolo11n");
      }
      if (i === 1) ctx.log("checkpoints every 10 epochs, plus last.pt");
      if (i === 2) ctx.log("interrupt at any point, nothing is lost");
      if (i === 3) {
        epoch = EPOCHS;
        ctx.log("best.pt: mAP@50 0.99 on the coin detector");
      }
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      if (stage === 2 && !stopped && lt > 3) {
        stopped = true;
        paused = true;
        pauseUntil = t + 2.6;
        ctx.log("^C  KeyboardInterrupt, last.pt written", true);
      }
      if (paused && stage === 2 && pauseUntil && t > pauseUntil) {
        paused = false;
        pauseUntil = 0;
        ctx.log(`resuming from last.pt at epoch ${Math.floor(epoch)}`);
      }
      if (!paused && stage !== 3) {
        const before = Math.floor(epoch);
        epoch = Math.min(EPOCHS, epoch + dt * 9);
        if (epoch >= EPOCHS) epoch = 0;
        const now = Math.floor(epoch);
        if (now !== before && now % 10 === 0 && now > 0) {
          saves.push(now);
          flash = 1;
          ctx.log(`saved epoch_${now}.pt`);
        }
        if (now < before) saves.length = 0;
      }
      flash = Math.max(0, flash - dt * 1.4);

      c.clear();
      const vertical = ctx.w / ctx.h < 1.05;
      const pad = 20;
      const cx = pad, cy = pad + 24;
      const cw = vertical ? ctx.w - pad * 2 : ctx.w * 0.58 - pad;
      const ch = vertical ? ctx.h * 0.4 : ctx.h * 0.62;

      // chart frame
      c.text("loss", cx, cy - 8, { mono: true, size: 10, color: "#b9a9c9" });
      c.text("mAP@50", cx + cw, cy - 8, { mono: true, size: 10, color: ctx.col.sigHex, align: "right" });
      g.strokeStyle = "rgba(255,247,239,0.1)";
      g.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        g.beginPath();
        g.moveTo(cx, cy + (ch / 4) * i + 0.5);
        g.lineTo(cx + cw, cy + (ch / 4) * i + 0.5);
        g.stroke();
      }
      const px = (e: number) => cx + (e / EPOCHS) * cw;
      const curve = (fn: (e: number) => number, lo: number, hi: number, col: string, lw = 1.6) => {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        const n = Math.floor(epoch);
        for (let e = 0; e <= n; e++) {
          const y = cy + ch - ((fn(e) - lo) / (hi - lo)) * ch;
          e ? g.lineTo(px(e), y) : g.moveTo(px(e), y);
        }
        g.stroke();
        const ey = cy + ch - ((fn(n) - lo) / (hi - lo)) * ch;
        g.fillStyle = col;
        g.beginPath();
        g.arc(px(n), ey, 3, 0, 7);
        g.fill();
      };
      curve((e) => loss(e, 1), 0, 1.8, "#f3efe8");
      curve((e) => loss(e, 0.7), 0, 1.8, "#b9a9c9");
      curve(map, 0, 1, ctx.col.sigHex, 2);
      // checkpoint flags
      for (const s of saves) {
        g.strokeStyle = rgba(ctx.col.sigHex, 0.35);
        g.setLineDash([2, 3]);
        g.beginPath();
        g.moveTo(px(s), cy);
        g.lineTo(px(s), cy + ch);
        g.stroke();
        g.setLineDash([]);
        if (stage === 1) c.text(`${s}`, px(s), cy + ch + 14, { mono: true, size: 9.5, color: "#b9a9c9", align: "center" });
      }
      if (paused) {
        g.fillStyle = "rgba(255,106,85,0.1)";
        g.fillRect(cx, cy, cw, ch);
        c.tag("INTERRUPTED  last.pt saved", cx + 10, cy + 24, ctx.col.warnHex, "#13082a");
      }
      c.text(`epoch ${String(Math.floor(epoch)).padStart(3, " ")}/${EPOCHS}`, cx, cy + ch + (stage === 1 ? 32 : 18), { mono: true, size: 11 });

      // validation preview: coins with boxes that tighten as training goes on
      const q = clamp(map(Math.floor(epoch)) / 0.99);
      const gx = vertical ? pad : cx + cw + 28;
      const gy = vertical ? cy + ch + 46 : cy - 8;
      const gw = vertical ? ctx.w - pad * 2 : ctx.w - gx - pad;
      const gh = vertical ? ctx.h - gy - 14 : ctx.h - gy - pad;
      const cols = vertical ? 4 : 3;
      const rows = 2;
      const cell = Math.min(gw / cols, gh / rows) - 8;
      if (cell > 40) {
        c.text("validation batch", gx, gy - 4, { mono: true, size: 10, color: "#b9a9c9" });
        for (let k = 0; k < cols * rows; k++) {
          const ox = gx + (k % cols) * (cell + 8), oy = gy + 6 + Math.floor(k / cols) * (cell + 8);
          g.fillStyle = "rgba(28,17,48,0.8)";
          c.rr(ox, oy, cell, cell, 6);
          g.fill();
          const r = cell * (0.2 + hash(k + 3) * 0.08);
          const mx = ox + cell * (0.35 + hash(k) * 0.3), my = oy + cell * (0.35 + hash(k + 11) * 0.3);
          const grd = g.createRadialGradient(mx - r * 0.3, my - r * 0.3, 2, mx, my, r);
          grd.addColorStop(0, "#ffe6a3");
          grd.addColorStop(1, "#cc2454");
          g.fillStyle = grd;
          g.beginPath();
          g.arc(mx, my, r, 0, 7);
          g.fill();
          g.strokeStyle = "rgba(255,247,239,0.12)";
          g.beginPath();
          g.arc(mx, my, r * 0.78, 0, 7);
          g.stroke();
          const j = (1 - q) * cell * 0.22;
          const jx = (hash(k + epoch * 0.07) - 0.5) * 2 * j, jy = (hash(k + 5 + epoch * 0.05) - 0.5) * 2 * j, js = (1 - q) * r * 0.5 * (hash(k + 8) - 0.3);
          if (q > 0.08) {
            const col = q > 0.55 ? ctx.col.sigHex : ctx.col.warnHex;
            c.bracket(mx - r - 3 + jx, my - r - 3 + jy, r * 2 + 6 + js, r * 2 + 6 + js, col, 6);
            c.tag(`coin ${(0.3 + q * 0.69).toFixed(2)}`, mx - r - 3 + jx, my - r - 4 + jy, col, q > 0.55 ? "#13082a" : "#13082a");
          }
        }
      }

      const e = Math.floor(epoch);
      ctx.read("e", "Epoch", `${e} / ${EPOCHS}`, (e / EPOCHS) * 100);
      ctx.read("b", "box loss", loss(e, 1).toFixed(3), (loss(e, 1) / 1.7) * 100);
      ctx.read("cl", "cls loss", loss(e, 0.7).toFixed(3), (loss(e, 0.7) / 1.3) * 100);
      ctx.read("m", "mAP@50 (this run model)", map(e).toFixed(3), map(e) * 100);
      ctx.read("s", "Checkpoints", String(saves.length + 1), undefined);
    },
  };
};
export default make;
