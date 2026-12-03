// Legal AI chatbot: document chunks live in an embedding space, a question is embedded, FAISS-style nearest search
// picks the chunks, the answer streams with its sources. Ask outside the documents and it says so instead of inventing sources.
// The documents and answers are samples written for this demo.
import { createStage } from "../gl3d";
import type { Factory } from "../mount";
import { hash } from "../c2d";

const DOCS = [
  { n: "lease.pdf", c: [-2.6, 0.4, 0.6] },
  { n: "nda.pdf", c: [-0.9, 1.4, -2.4] },
  { n: "employment.pdf", c: [2.3, 0.2, -1.4] },
  { n: "invoice_policy.pdf", c: [2.5, 1.3, 1.7] },
  { n: "vendor_terms.pdf", c: [-0.4, -0.7, 2.7] },
];
const Q = [
  { q: "How much notice does the lease require?", doc: 0, a: "The lease requires 60 days written notice before ending the tenancy.", pages: ["p.4", "p.9"] },
  { q: "How long does the NDA last?", doc: 1, a: "The confidentiality duty lasts three years after the agreement ends.", pages: ["p.2", "p.6"] },
  { q: "When are invoices due?", doc: 3, a: "Invoices are due 30 days from receipt, late fees start after day 45.", pages: ["p.1", "p.3"] },
];
const PER = 90;
const N = DOCS.length * PER;
const OUT = { q: "Who won the 2018 football world cup?", a: "France won it. This is general knowledge, not from your documents." };

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  st.cam.dist = 11.5;
  st.goal.dist = 11.5;
  st.goal.pitch = 0.3;
  st.cam.ty = 0.4;
  const pts = st.points(N, 3.3);
  const hi = st.points(8, 8);
  const sheets = DOCS.map((d) => {
    const m = st.lit(st.geo.box(0.9, 1.2, 0.03), { color: [0.85, 0.88, 0.86], rim: 0.4, opacity: 0.92 });
    m.position.set(d.c[0], d.c[1] + 1.5, d.c[2]);
    return m;
  });
  const P: number[][] = [];
  for (let d = 0; d < DOCS.length; d++)
    for (let i = 0; i < PER; i++) {
      const gs = () => Math.sqrt(-2 * Math.log(hash(d * 999 + i * 3 + Math.random() * 0 + 1) + 1e-6)) * Math.cos(6.283 * hash(d * 77 + i * 5 + 2));
      P.push([DOCS[d].c[0] + gs() * 0.55, DOCS[d].c[1] + (hash(d * 31 + i) - 0.5) * 1.3, DOCS[d].c[2] + (hash(d * 17 + i * 3) - 0.5) * 1.7]);
    }
  P.forEach((p, i) => pts.pos.set(p, i * 3));
  const lines = st.lines(40, { color: ctx.col.sig, opacity: 0.9 });
  const sheetLines = st.lines(400, { color: [0.6, 0.66, 0.64], opacity: 0.12 });

  let qi = 0, outside = false;
  let stage = 0, t0 = 0, time = 0;
  const query = [0, 0, 0];
  let top: { i: number; d: number }[] = [];
  const typed = (s: string, k: number) => s.slice(0, Math.floor(Math.min(1, Math.max(0, k)) * s.length));

  const target = () => (outside ? [0.2, 3.6, 0.2] : [DOCS[Q[qi].doc].c[0] + 0.1, DOCS[Q[qi].doc].c[1] + 0.2, DOCS[Q[qi].doc].c[2] + 0.1]);
  const search = () => {
    const t = target();
    top = P.map((p, i) => ({ i, d: Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]) })).sort((a, b) => a.d - b.d).slice(0, 5);
  };
  search();
  ctx.action("ask", "Ask the next question", () => {
    qi = (qi + 1) % Q.length;
    outside = false;
    t0 = time;
    search();
    ctx.log(`Q: ${Q[qi].q}`);
  });
  ctx.action("out", "Ask outside the documents", (on) => {
    outside = on;
    t0 = time;
    search();
    ctx.log(on ? `Q: ${OUT.q}` : `Q: ${Q[qi].q}`);
  }, true);

  return {
    dwell: 10,
    resize: () => st.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["documents are split into chunks, OCR for scans", "FAISS finds the chunks closest to the question", "a Groq-hosted LLM streams the reply", "sources are listed, origin is stated"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      const tg = target();
      const fly = stage === 0 ? 0 : Math.min(1, lt / 1.4);
      const e = 1 - Math.pow(1 - fly, 3);
      query[0] = 6 + (tg[0] - 6) * e;
      query[1] = 3 + (tg[1] - 3) * e;
      query[2] = 5 + (tg[2] - 5) * e;

      // chunks appear document by document during ingest
      const ingest = stage === 0 ? Math.min(N, Math.floor(lt * 45)) : N;
      pts.range(ingest);
      const topSet = new Set(top.map((o) => o.i));
      for (let i = 0; i < N; i++) {
        const d = Math.floor(i / PER);
        const isTop = stage >= 1 && topSet.has(i);
        const mine = !outside && d === Q[qi].doc && stage >= 1;
        const a = isTop ? 1 : mine ? 0.65 : 0.38;
        const c = isTop || mine ? ctx.col.sig : [0.75, 0.8, 0.78];
        pts.col[i * 3] = c[0] * a;
        pts.col[i * 3 + 1] = c[1] * a;
        pts.col[i * 3 + 2] = c[2] * a;
      }
      pts.push();
      // the query point and the five chunks it picked, drawn larger
      hi.range(stage >= 1 ? 6 : 0);
      hi.pos.set(query, 0);
      hi.col.set([1, 1, 1], 0);
      top.forEach((o, k) => {
        hi.pos.set(P[o.i], (k + 1) * 3);
        hi.col.set(outside ? ctx.col.warn : ctx.col.sig, (k + 1) * 3);
      });
      hi.push();
      lines.clear();
      if (stage >= 1) top.forEach((o) => lines.seg(query[0], query[1], query[2], P[o.i][0], P[o.i][1], P[o.i][2], outside ? ctx.col.warn : ctx.col.sig));
      lines.flush();
      sheetLines.clear();
      DOCS.forEach((d, i) => {
        sheets[i].rotation.y = Math.sin(t * 0.5 + i) * 0.2;
        sheets[i].position.y = d.c[1] + 1.6 + Math.sin(t * 0.8 + i) * 0.05;
        for (let k = 0; k < PER; k += 3) sheetLines.seg(d.c[0], d.c[1] + 1.5, d.c[2], P[i * PER + k][0], P[i * PER + k][1], P[i * PER + k][2]);
      });
      if (stage === 0) sheetLines.flush();
      else {
        sheetLines.clear();
        sheetLines.flush();
      }
      st.render(dt, t);

      DOCS.forEach((d, i) => {
        const p = st.project(d.c[0], d.c[1] + 2.4, d.c[2]);
        if (p.ok && (stage > 0 || lt > i * 0.9)) ctx.label(`d${i}`, p.x - 30, p.y - 4, d.n, !outside && stage >= 1 && Q[qi].doc === i ? "lbl--sig" : "lbl--dim");
      });
      const qp = st.project(query[0], query[1], query[2]);
      if (stage >= 1 && qp.ok) {
        ctx.label("q", qp.x + 12, qp.y - 28, outside ? OUT.q : Q[qi].q, "");
        if (stage === 2 || stage === 3) {
          const a = outside ? OUT.a : Q[qi].a;
          ctx.label("a", qp.x + 12, qp.y - 6, typed(a, (lt - 0.3) / 2.2), "lbl--note");
        }
      }
      if (stage === 3 && lt > 1.8 && qp.ok) {
        if (outside) ctx.label("src", qp.x + 12, qp.y + 70, "no source: general knowledge", "lbl--warn");
        else
          top.slice(0, 2).forEach((o, k) => {
            const p = st.project(P[o.i][0], P[o.i][1], P[o.i][2]);
            if (p.ok) ctx.label(`s${k}`, p.x + 8, p.y - 8, `[${k + 1}] ${DOCS[Math.floor(o.i / PER)].n} ${Q[qi].pages[k]}`, "lbl--sig");
          });
      }

      ctx.read("ch", "Chunks indexed", String(ingest), (ingest / N) * 100);
      if (stage >= 1) {
        ctx.read("k", "Top-k", "5");
        ctx.read("ds", "Nearest distance", top[0].d.toFixed(2), Math.max(0, 100 - top[0].d * 22), outside);
      }
      if (stage >= 2) ctx.read("sc", "Scope", "one project's documents");
      if (stage === 3) ctx.read("or", "Answer origin", outside ? "general knowledge" : "your documents", undefined, outside);
    },
    dispose: () => st.dispose(),
  };
};
export default make;
