// Legal AI chatbot: a question is compared with every piece of every document, the closest pieces answer it.
// The documents and answers are samples written for this demo.
import { create2d, ease, hash } from "../c2d";
import type { Factory } from "../mount";
const DOCS = ["lease.pdf", "nda.pdf", "employment.pdf", "invoices.pdf", "vendors.pdf"], PER = 24;
const Q = [
  { q: "How much notice does the lease require?", doc: 0, a: "60 days written notice before the tenancy ends.", from: "lease.pdf, pages 4 and 9" },
  { q: "How long does the NDA last?", doc: 1, a: "Three years after the agreement ends.", from: "nda.pdf, pages 2 and 6" },
  { q: "When are invoices due?", doc: 3, a: "30 days from receipt. Late fees start after day 45.", from: "invoices.pdf, pages 1 and 3" },
  { q: "Who won the 2018 football world cup?", doc: -1, a: "France. This is general knowledge, not from your documents.", from: "No source in your files" },
];
const make: Factory = (ctx) => {
  const c = create2d(ctx), g = c.g; let stage = 0, qi = 0, t0 = 0, now = 0;
  ctx.action("ask", "Ask the next question", () => { qi = (qi + 1) % Q.length; ctx.go(1); });
  return {
    dwell: 6, resize: () => c.resize(), stage(i) { stage = i; t0 = now; },
    update(_dt, t) {
      now = t; c.clear(); const w = Math.min(ctx.w - 40, 760), x0 = (ctx.w - w) / 2, cw = w / DOCS.length, q = Q[qi], k = ease((t - t0) / 1.2), top = Math.max(90, ctx.h * 0.12), hits: number[][] = [];
      DOCS.forEach((d, i) => {
        const x = x0 + i * cw + 8, W = cw - 16; c.text(ctx.w < 560 ? d.replace(".pdf", "").replace("employment", "job") : d, x, top - 12, { size: ctx.w < 560 ? 12 : 15, weight: 700 }); g.fillStyle = "#13082a"; c.rr(x, top, W, 190, 6); g.fill();
        for (let j = 0; j < PER; j++) {
          const on = stage > 0 && i === q.doc && (j === 5 || j === 14 || j === 15), show = stage > 0 ? 1 : ease((t - t0) * 1.6 - j * 0.07 - i * 0.12), y = top + 14 + j * 7.1; if (on) hits.push([x + W / 2, y]);
          g.globalAlpha = show; g.fillStyle = on ? "#ff4d5e" : "rgba(255,247,239,0.2)"; g.fillRect(x + 10, y, (W - 20) * (0.55 + 0.45 * hash(i * 31 + j)), on ? 5 : 3); g.globalAlpha = 1;
        }
      });
      const qy = top + 250; g.fillStyle = "#ff9a3c"; c.rr(x0, qy, w, 46, 10); g.fill(); c.text(stage === 0 ? (ctx.w < 560 ? "Pages become short pieces" : "Every page becomes short pieces the search can compare") : q.q, x0 + 18, qy + 29, { size: ctx.w < 560 ? 14 : 18, weight: 700, color: "#13082a" });
      if (stage > 0) hits.forEach((h) => { g.strokeStyle = "#ff4d5e"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0 + w / 2, qy); g.bezierCurveTo(x0 + w / 2, qy - 40 * k, h[0], qy - 20, h[0] + 0, qy + (h[1] + 4 - qy) * k); g.stroke(); });
      if (stage > 1) { c.text(q.a.slice(0, Math.floor(q.a.length * Math.min(1, (t - t0) / 1.4) + (stage > 2 ? 99 : 0))), x0 + 4, qy + 84, { size: ctx.w < 560 ? 14 : 19 }); }
      if (stage > 2) { g.globalAlpha = k; g.fillStyle = q.doc < 0 ? "#b9a9c9" : "#ffe6a3"; g.font = "700 15px sans-serif"; c.rr(x0, qy + 104, 250, 34, 6); g.fill(); c.text(q.from, x0 + 12, qy + 126, { size: 15, weight: 700, color: "#13082a" }); g.globalAlpha = 1; }
      ctx.read("p", "Pieces compared", String(DOCS.length * PER)); if (stage > 0) ctx.read("h", "Close enough to use", String(hits.length));
    },
  };
};
export default make;
