// Pashto speech recognition: audio becomes a log-mel spectrogram, then the stock and the fine-tuned model decode it.
// The audio here is synthetic and the example sentence is illustrative. My measured word error rates are in the repo.
import { create2d, clamp, ease, hash, MONO } from "../c2d";
import type { Factory } from "../mount";

const REF = ["سلام،", "تاسو", "څنګه", "یاست؟"];
const STOCK = ["سلام،", "تاسو", "خنګه", "یاسد؟"];
const GLOSS = ["hello", "you", "how", "are (you)"];
const ROWS = 56;
const COLS = 180;

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  const spec = document.createElement("canvas");
  spec.width = COLS;
  spec.height = ROWS;
  const sg = spec.getContext("2d")!;
  const col = sg.createImageData(1, ROWS);
  let stage = 0;
  let t0 = 0;
  let time = 0;
  let sNext = 0;
  let train = 0;

  // the speech envelope: four syllable bursts with short gaps
  const env = (t: number) => {
    const u = (t * 0.7) % 4.6;
    const k = u % 1.15;
    return u < 4.6 && k < 0.9 ? Math.pow(Math.sin((k / 0.9) * Math.PI), 0.7) : 0;
  };
  const sample = (t: number) => {
    const wi = Math.floor(((t * 0.7) % 4.6) / 1.15);
    const e = env(t);
    const f1 = 9 + 7 * Math.sin(t * 5.1 + wi * 1.7), f2 = 24 + 9 * Math.sin(t * 3.3 + wi * 2.3), f3 = 40 + 5 * Math.sin(t * 2.1);
    for (let y = 0; y < ROWS; y++) {
      const v = e * (Math.exp(-((y - f1) ** 2) / 14) + 0.8 * Math.exp(-((y - f2) ** 2) / 30) + 0.45 * Math.exp(-((y - f3) ** 2) / 40)) + 0.06 * hash(y + t * 50);
      const k = clamp(v) ;
      const s = ROWS - 1 - y;
      const [r, gg, b] = ctx.col.sig;
      col.data[s * 4] = Math.round((8 + k * (r * 255 - 8)) * (0.4 + k * 0.6) + k * k * 90);
      col.data[s * 4 + 1] = Math.round((12 + k * (gg * 255 - 12)) * (0.4 + k * 0.6) + k * k * 90);
      col.data[s * 4 + 2] = Math.round((14 + k * (b * 255 - 14)) * (0.4 + k * 0.6) + k * k * 90);
      col.data[s * 4 + 3] = 255;
    }
  };

  const word = (w: string, x: number, y: number, color: string, size = 22) => c.text(w, x, y, { size, color, align: "center", rtl: true });

  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      train = 0;
      ctx.log(["audio in, 16 kHz mono", "whisper-small decodes Pashto as is", "fine-tuning on Pashto Common Voice", "same audio, both models, word by word"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      // scroll the spectrogram one column at a time
      while (sNext < t) {
        sNext += 1 / 36;
        sg.drawImage(spec, -1, 0);
        sample(sNext);
        sg.putImageData(col, COLS - 1, 0);
      }
      c.clear();
      const pad = 20;
      const W = ctx.w - pad * 2;
      const wy = pad + 22;
      const wh = Math.max(60, ctx.h * 0.17);

      c.text("waveform", pad, wy - 8, { mono: true, size: 10, color: "#7f8a86" });
      g.strokeStyle = ctx.col.sigHex;
      g.lineWidth = 1.3;
      g.beginPath();
      for (let i = 0; i < W; i += 2) {
        const tt = t - (W - i) / 90;
        const a = env(tt) * (0.55 + 0.45 * Math.sin(tt * 90 + hash(Math.floor(tt * 40)) * 6));
        const y = wy + wh / 2 + a * wh * 0.46 * (i % 4 === 0 ? -1 : 1) * (0.5 + 0.5 * hash(i + Math.floor(t * 20)));
        i ? g.lineTo(pad + i, y) : g.moveTo(pad, wy + wh / 2);
        g.lineTo(pad + i, wy + wh / 2 - (y - (wy + wh / 2)));
      }
      g.stroke();

      const sy = wy + wh + 30;
      const sh = Math.max(70, ctx.h * 0.24);
      c.text("log-mel spectrogram, 56 bands", pad, sy - 8, { mono: true, size: 10, color: "#7f8a86" });
      g.imageSmoothingEnabled = true;
      g.drawImage(spec, pad, sy, W, sh);
      g.strokeStyle = "rgba(230,233,231,0.14)";
      g.strokeRect(pad + 0.5, sy + 0.5, W - 1, sh - 1);

      // the decode area
      const dy = sy + sh + 34;
      const rowH = Math.min(90, (ctx.h - dy - 14) / (stage === 3 ? 2 : 1));
      const dw = W / 4;
      const show = (y: number, label: string, words: string[], fix: number, reveal: number) => {
        c.text(label, pad, y - 12, { mono: true, size: 10, color: "#7f8a86" });
        words.forEach((w, i) => {
          const a = clamp(reveal - i * 0.55);
          if (a <= 0) return;
          const wrong = w !== REF[i];
          const cx = pad + dw * (3.5 - i);
          g.globalAlpha = ease(a);
          if (wrong && fix < 1) {
            g.fillStyle = "rgba(255,107,74,0.12)";
            c.rr(cx - dw * 0.42, y - 2, dw * 0.84, rowH * 0.5, 6);
            g.fill();
          }
          word(fix >= 1 && wrong ? REF[i] : w, cx, y + rowH * 0.3, wrong && fix < 1 ? ctx.col.warnHex : "#e6e9e7");
          c.text(GLOSS[i], cx, y + rowH * 0.3 + 18, { mono: true, size: 9.5, color: "#7f8a86", align: "center" });
          g.globalAlpha = 1;
        });
      };

      let wer = "";
      if (stage === 0) {
        c.text("the audio is read as an image, one column every 25 ms", pad, dy + 6, { mono: true, size: 11, color: "#7f8a86" });
      } else if (stage === 1) {
        show(dy, "whisper-small, stock", STOCK, 0, lt / 0.9);
        wer = lt > 3.2 ? "0.50" : "...";
      } else if (stage === 2) {
        train = clamp(lt / 6);
        c.text("fine-tuning", pad, dy - 12, { mono: true, size: 10, color: "#7f8a86" });
        g.fillStyle = "rgba(230,233,231,0.1)";
        c.rr(pad, dy, W, 8, 4);
        g.fill();
        g.fillStyle = ctx.col.sigHex;
        c.rr(pad, dy, W * train, 8, 4);
        g.fill();
        // loss curve
        g.strokeStyle = "#e6e9e7";
        g.lineWidth = 1.4;
        g.beginPath();
        for (let i = 0; i <= 120 * train; i++) {
          const x = pad + (i / 120) * W;
          const y = dy + 60 - (Math.exp(-i / 34) * 36 + 3 * hash(i) * Math.exp(-i / 60));
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
        c.text("training loss on Common Voice (Pashto)", pad, dy + 76, { mono: true, size: 10, color: "#7f8a86" });
        wer = train > 0.98 ? "done" : "...";
      } else {
        show(dy, "whisper-small, stock", STOCK, 0, 3);
        show(dy + rowH + 10, "whisper-small, fine-tuned", REF, 1, lt / 0.8);
        wer = "0.50 vs 0.00";
      }

      ctx.read("sr", "Sample rate", "16 kHz");
      ctx.read("mel", "Mel bands", String(ROWS));
      if (stage >= 1) ctx.read("wer", "Word error, this clip", wer || "...", stage === 3 ? 50 : undefined, stage !== 2);
      if (stage === 2) ctx.read("tr", "Fine-tune progress", `${Math.round(train * 100)}%`, train * 100);
    },
  };
};
export default make;
