// AI meeting summarizer: a recording becomes a transcript, the transcript is chunked, each chunk is summarised,
// and the action items are pulled out. The conversation is made up for the demo.
import { create2d, clamp, ease, hash, lerp, rgba } from "../c2d";
import type { Factory } from "../mount";

const LINES: [string, string][] = [
  ["Sara", "Let's lock the release for Thursday."],
  ["Omar", "QA still has two open bugs on the export flow."],
  ["Sara", "Then Omar fixes both by Wednesday noon."],
  ["Ali", "I will update the changelog and notify support."],
  ["Omar", "The PDF export needs a retest on large files."],
  ["Sara", "Agreed. Ali, please book the retest slot."],
];
const SUMMARY = ["Release is set for Thursday.", "Two export bugs remain, fix due Wednesday noon.", "PDF export gets a large-file retest."];
const ACTIONS = ["Omar: fix the two export bugs by Wed 12:00", "Ali: update changelog, notify support", "Ali: book the large-file retest"];
const WHO: Record<string, number> = { Sara: 0, Omar: 1, Ali: 2 };

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  let stage = 0;
  let t0 = 0;
  let time = 0;

  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["recording.wav loaded", "chunking at sentence ends to fit the model", "BART summarises each chunk, pieces are joined", "action items pulled out, PDF export ready"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const pad = 20;
      const W = ctx.w - pad * 2;
      const colors = [ctx.col.sigHex, "#e6e9e7", "#9aa5a1"];

      // the recording as a strip of coloured speaker segments
      const sy = pad + 18;
      c.text("recording", pad, sy - 6, { mono: true, size: 10, color: "#7f8a86" });
      const heard = stage === 0 ? clamp(lt / 6) : 1;
      LINES.forEach(([who], i) => {
        const x0 = pad + (i / LINES.length) * W, w = W / LINES.length - 3;
        g.fillStyle = rgba(colors[WHO[who]], 0.16 + (i / LINES.length < heard ? 0.2 : 0));
        c.rr(x0, sy, w, 34, 5);
        g.fill();
        g.strokeStyle = colors[WHO[who]];
        g.lineWidth = 1.2;
        g.beginPath();
        for (let k = 0; k < w; k += 2) {
          const a = (hash(i * 50 + k) * 0.8 + 0.2) * (i / LINES.length < heard ? 1 : 0.2);
          g.moveTo(x0 + k, sy + 17 - a * 12);
          g.lineTo(x0 + k, sy + 17 + a * 12);
        }
        g.stroke();
      });
      if (stage === 0) {
        g.fillStyle = "#fff";
        g.fillRect(pad + heard * W, sy - 4, 1.5, 42);
      }

      // the transcript
      const ty = sy + 62;
      const lh = Math.min(26, (ctx.h - ty - 20) / (LINES.length + (stage >= 2 ? 0.5 : 0)));
      const shown = stage === 0 ? lt / 0.95 : LINES.length;
      const chunkOf = (i: number) => Math.floor(i / 2);
      const leftW = stage >= 2 && ctx.w > 640 ? W * 0.58 : W;
      LINES.forEach(([who, text], i) => {
        const k = clamp(shown - i);
        if (k <= 0) return;
        const y = ty + i * lh;
        g.globalAlpha = ease(k);
        c.text(who, pad, y + 14, { mono: true, size: 10.5, color: colors[WHO[who]] });
        const s = text.slice(0, Math.ceil(text.length * (stage === 0 ? Math.min(1, k * 1.2) : 1)));
        c.text(s, pad + 52, y + 14, { size: leftW < 500 ? 11 : 13 });
        g.globalAlpha = 1;
      });
      if (stage >= 1) {
        for (let k = 0; k < 3; k++) {
          const reveal = stage === 1 ? clamp((lt - k * 0.9) / 0.5) : 1;
          if (reveal <= 0) continue;
          const y = ty + k * 2 * lh - 1;
          g.strokeStyle = rgba(ctx.col.sigHex, 0.9 * reveal);
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(pad + 44, y + 3);
          g.lineTo(pad + 40, y + 3);
          g.lineTo(pad + 40, y + 2 * lh - 3);
          g.lineTo(pad + 44, y + 2 * lh - 3);
          g.stroke();
          c.text(`chunk ${k + 1}`, pad + 38, y + 2 * lh + 6 > ctx.h ? y : y + lh * 1.0 + 4, { mono: true, size: 9, color: ctx.col.sigHex, align: "right" });
        }
      }

      // summary and action items, on the right on wide views
      if (stage >= 2) {
        const wide = ctx.w > 640;
        const x = wide ? pad + W * 0.62 : pad;
        const y = wide ? ty : ty + LINES.length * lh + 14;
        const w = wide ? W * 0.38 : W;
        g.fillStyle = "rgba(255,255,255,0.03)";
        c.rr(x, y - 8, w, wide ? lh * 6.2 : 90, 10);
        g.fill();
        g.strokeStyle = "rgba(230,233,231,0.14)";
        g.stroke();
        c.text("summary", x + 14, y + 12, { mono: true, size: 10, color: ctx.col.sigHex });
        SUMMARY.forEach((s, i) => {
          const k = clamp((lt - 0.4 - i * 0.9) / 0.6);
          g.globalAlpha = ease(k);
          c.text(`- ${s}`.slice(0, Math.ceil(s.length * clamp(k * 1.4)) + 2), x + 14, y + 34 + i * 18, { size: w < 300 ? 10.5 : 12 });
          g.globalAlpha = 1;
        });
        if (stage === 3) {
          c.text("action items", x + 14, y + 100, { mono: true, size: 10, color: ctx.col.sigHex });
          ACTIONS.forEach((s, i) => {
            const k = clamp((lt - 0.4 - i * 0.7) / 0.5);
            g.globalAlpha = ease(k);
            g.strokeStyle = ctx.col.sigHex;
            g.strokeRect(x + 14.5, y + 112 + i * 20, 10, 10);
            if (k > 0.8) {
              g.beginPath();
              g.moveTo(x + 17, y + 117 + i * 20);
              g.lineTo(x + 19.5, y + 120 + i * 20);
              g.lineTo(x + 23, y + 114 + i * 20);
              g.stroke();
            }
            c.text(s, x + 32, y + 121 + i * 20, { size: w < 300 ? 10 : 11.5 });
            g.globalAlpha = 1;
          });
          const pk = clamp((lt - 3) / 0.7);
          if (pk > 0) {
            g.globalAlpha = ease(pk);
            c.tag("export.pdf", x + w - 84, y + wide ? lh * 6.2 - 18 : 82, ctx.col.sigHex);
            g.globalAlpha = 1;
          }
        }
      }

      const n = Math.min(LINES.length, Math.floor(shown));
      ctx.read("sp", "Speakers", "3");
      ctx.read("ln", "Sentences", `${n} / ${LINES.length}`, (n / LINES.length) * 100);
      if (stage >= 1) ctx.read("ck", "Chunks", "3");
      if (stage >= 2) ctx.read("sm", "Summary lines", String(Math.min(3, Math.floor((lt - 0.4) / 0.9) + 1)));
      if (stage === 3) ctx.read("ai", "Action items", String(Math.min(3, Math.max(0, Math.floor((lt - 0.4) / 0.7) + 1))));
    },
  };
};
export default make;
