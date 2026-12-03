// Search engine: a real inverted index with word positions, built in the browser from five tiny documents.
// Queries support plain words, "exact phrases" and -excluded words, evaluated the same way the C++ version does.
import { create2d, clamp, ease, lerp, rgba } from "../c2d";
import type { Factory } from "../mount";

const DOCS = ["deep learning models see images", "learning to see with deep vision models", "cats and dogs images dataset", "deep learning for cats and dogs", "vision transformers beat old vision models"];
const QUERIES = ['"deep learning"', "deep -vision", "cats images", '"vision models"'];
const words = DOCS.map((d) => d.split(" "));
const index = new Map<string, [number, number][]>();
words.forEach((ws, d) => ws.forEach((w, p) => index.set(w, [...(index.get(w) ?? []), [d, p]])));

type Q = { phrases: string[][]; ands: string[]; nots: string[]; terms: string[] };
function parse(q: string): Q {
  const phrases: string[][] = [];
  const rest = q.replace(/"([^"]+)"/g, (_, p) => (phrases.push(p.split(" ")), ""));
  const toks = rest.split(/\s+/).filter(Boolean);
  const nots = toks.filter((t) => t.startsWith("-")).map((t) => t.slice(1));
  const ands = toks.filter((t) => !t.startsWith("-"));
  return { phrases, ands, nots, terms: [...phrases.flat(), ...ands, ...nots] };
}
function evaluate(q: Q) {
  const docsWith = (w: string) => new Set((index.get(w) ?? []).map(([d]) => d));
  let res = new Set(DOCS.map((_, i) => i));
  for (const a of q.ands) res = new Set([...res].filter((d) => docsWith(a).has(d)));
  for (const ph of q.phrases) {
    res = new Set([...res].filter((d) => words[d].some((_, p) => ph.every((w, k) => words[d][p + k] === w))));
  }
  const excluded = new Set<number>();
  for (const n of q.nots) for (const d of docsWith(n)) if (res.has(d)) (res.delete(d), excluded.add(d));
  return { hits: [...res].sort(), excluded };
}

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  let stage = 0, t0 = 0, time = 0, qi = 0;
  ctx.action("q", "Next query", () => {
    qi = (qi + 1) % QUERIES.length;
    t0 = time;
    ctx.log(`query ${QUERIES[qi]}`);
  });
  const terms = [...index.keys()];

  return {
    dwell: 10,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["every word is stored with doc and position", "parse words, phrases and exclusions", "read the posting list of each term", "positions confirm phrases, exclusions drop documents"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const wide = ctx.w > 640;
      const pad = 20;
      const q = parse(QUERIES[qi]);
      const { hits, excluded } = evaluate(q);

      // documents
      const dw = wide ? Math.min(300, ctx.w * 0.4) : ctx.w - pad * 2;
      const rh = Math.min(48, (ctx.h - 90) / DOCS.length);
      c.text("documents", pad, 28, { mono: true, size: 10, color: "#7f8a86" });
      DOCS.forEach((d, i) => {
        const y = 40 + i * rh;
        const hit = stage >= 3 && hits.includes(i);
        const ex = stage >= 3 && excluded.has(i);
        g.fillStyle = hit ? "rgba(95,240,200,0.10)" : "rgba(255,255,255,0.03)";
        c.rr(pad, y, dw, rh - 6, 7);
        g.fill();
        g.strokeStyle = hit ? ctx.col.sigHex : "rgba(230,233,231,0.14)";
        g.stroke();
        c.text(`d${i}`, pad + 10, y + (rh - 6) / 2 + 4, { mono: true, size: 10, color: "#7f8a86" });
        // draw each word so matches can be lit up
        g.font = `500 ${wide ? 12 : 10.5}px "Instrument Sans Variable", sans-serif`;
        let x = pad + 34;
        words[i].forEach((w, p) => {
          const isTerm = stage >= 2 && q.terms.includes(w);
          const inPhrase = stage >= 3 && q.phrases.some((ph) => ph.includes(w) && words[i].some((_, s) => ph.every((pw, k) => words[i][s + k] === pw) && p >= s && p < s + ph.length));
          const ww = g.measureText(w + " ").width;
          if (isTerm || inPhrase) {
            g.fillStyle = rgba(q.nots.includes(w) ? ctx.col.warnHex : ctx.col.sigHex, 0.22);
            g.fillRect(x - 2, y + (rh - 6) / 2 - 9, ww, 18);
          }
          c.text(w, x, y + (rh - 6) / 2 + 4, { size: wide ? 12 : 10.5, color: ex && q.nots.includes(w) ? ctx.col.warnHex : "#e6e9e7" });
          if (stage === 0 && wide) c.text(String(p), x, y + (rh - 6) / 2 + 16, { mono: true, size: 7.5, color: ctx.col.sigHex });
          x += ww;
        });
        if (ex) c.tag("excluded", pad + dw - 70, y + 16, ctx.col.warnHex, "#1a0600");
        if (hit) c.tag("match", pad + dw - 52, y + 16, ctx.col.sigHex);
      });

      // right side
      const rx = wide ? pad + dw + 28 : pad;
      const ry = wide ? 28 : 40 + DOCS.length * rh + 14;
      const rw = ctx.w - rx - pad;
      if (stage === 0) {
        c.text("inverted index: word -> (doc, position)", rx, ry, { mono: true, size: 10, color: "#7f8a86" });
        const shown = Math.floor(lt * 5);
        const rows = Math.floor((ctx.h - ry - 20) / 16);
        terms.slice(0, Math.min(shown, rows * (wide ? 2 : 1))).forEach((w, i) => {
          const col = wide ? Math.floor(i / rows) : 0;
          const y = ry + 20 + (i % rows) * 16;
          const x = rx + col * (rw / 2);
          c.text(w, x, y, { mono: true, size: 10.5 });
          c.text(index.get(w)!.map(([d, p]) => `${d}:${p}`).join(" "), x + 78, y, { mono: true, size: 10.5, color: ctx.col.sigHex });
        });
      } else {
        // the query, typed
        c.text("query", rx, ry, { mono: true, size: 10, color: "#7f8a86" });
        g.fillStyle = "rgba(255,255,255,0.04)";
        c.rr(rx, ry + 10, rw, 34, 8);
        g.fill();
        const typed = QUERIES[qi].slice(0, Math.ceil(clamp(lt / 1.4) * QUERIES[qi].length));
        c.text(typed + (Math.floor(time * 2) % 2 ? "" : "|"), rx + 14, ry + 32, { mono: true, size: 13 });
        let cy = ry + 60;
        if (stage >= 1) {
          const chips: [string, string][] = [...q.phrases.map((p) => ["PHRASE", p.join(" ")] as [string, string]), ...q.ands.map((a) => ["WORD", a] as [string, string]), ...q.nots.map((n) => ["EXCLUDE", n] as [string, string])];
          let x = rx;
          chips.forEach(([k, v], i) => {
            const a = clamp((lt - 1.4 - i * 0.35) / 0.3);
            g.font = `500 11px "JetBrains Mono Variable", monospace`;
            const w = g.measureText(`${k}  ${v}`).width + 18;
            g.globalAlpha = ease(a);
            g.fillStyle = k === "EXCLUDE" ? "rgba(255,107,74,0.14)" : "rgba(95,240,200,0.12)";
            c.rr(x, cy, w, 26, 6);
            g.fill();
            c.text(`${k}  ${v}`, x + 9, cy + 17, { mono: true, size: 11, color: k === "EXCLUDE" ? ctx.col.warnHex : "#e6e9e7" });
            g.globalAlpha = 1;
            x += w + 6;
          });
          cy += 40;
        }
        if (stage >= 2) {
          c.text("posting lists", rx, cy, { mono: true, size: 10, color: "#7f8a86" });
          const uniq = Array.from(new Set(q.terms));
          uniq.forEach((w, i) => {
            const a = clamp((lt - 2.6 - i * 0.4) / 0.4);
            g.globalAlpha = ease(a);
            c.text(w, rx, cy + 22 + i * 18, { mono: true, size: 11.5 });
            c.text((index.get(w) ?? []).map(([d, p]) => `d${d}:${p}`).join("  "), rx + 80, cy + 22 + i * 18, { mono: true, size: 11, color: q.nots.includes(w) ? ctx.col.warnHex : ctx.col.sigHex });
            g.globalAlpha = 1;
          });
          cy += 28 + uniq.length * 18;
        }
        if (stage >= 3 && lt > 3) {
          c.text(`result: ${hits.length ? hits.map((d) => `d${d}`).join(", ") : "no documents"}`, rx, Math.min(cy + 8, ctx.h - 18), { mono: true, size: 12, color: ctx.col.sigHex });
        }
      }
      ctx.read("dc", "Documents", String(DOCS.length));
      ctx.read("tm", "Distinct words", String(terms.length));
      ctx.read("ps", "Postings", String([...index.values()].reduce((a, v) => a + v.length, 0)));
      if (stage >= 1) ctx.read("q", "Query", QUERIES[qi]);
      if (stage >= 3) ctx.read("hit", "Matches", hits.length ? hits.map((d) => `d${d}`).join(" ") : "none");
    },
  };
};
export default make;
