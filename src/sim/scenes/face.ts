// Explainable deepfake detection on a 3D head model. The head is a parametric mesh I build here (jaw, brow, nose, eye sockets).
// Real and fake subjects alternate. The heat on the surface, the labelled regions and the scores are illustrative,
// the pipeline order (detect, explain, judge) and the model names are the real project.
import { Transform, Geometry } from "ogl";
import { createStage } from "../gl3d";
import type { Factory } from "../mount";
import { hash } from "../c2d";

const LON = 56, LAT = 40;
const g = (v: number, c: number, w: number) => Math.exp(-((v - c) * (v - c)) / w);

// a point on the head surface for longitude (0 = facing the camera) and latitude
function surf(lon: number, lat: number): [number, number, number] {
  let x = Math.cos(lat) * Math.sin(lon) * 0.82;
  let y = Math.sin(lat) * 1.1;
  let z = Math.cos(lat) * Math.cos(lon) * 0.92;
  const front = Math.max(0, Math.cos(lon)) ** 2 * Math.max(0, Math.cos(lat));
  if (lat < 0) x *= 1 - 0.36 * Math.pow(-Math.sin(lat), 1.4);
  if (lat < -0.55) z -= 0.08 * (-Math.sin(lat) - 0.5) * 0.9;
  z += 0.24 * g(x, 0, 0.012) * g(y, -0.06, 0.05) * front;
  z -= 0.07 * (g(x, 0.3, 0.012) + g(x, -0.3, 0.012)) * g(y, 0.22, 0.008) * front;
  z += 0.05 * g(y, 0.38, 0.004) * front;
  z -= 0.035 * g(y, -0.4, 0.0015) * g(x, 0, 0.05) * front;
  z += 0.03 * g(y, -0.38, 0.003) * g(x, 0, 0.03) * front;
  x += Math.sign(x) * 0.08 * g(Math.abs(lon), Math.PI / 2, 0.05) * g(y, 0, 0.03);
  return [x, y, z];
}

function buildHead() {
  const pos = new Float32Array((LON + 1) * (LAT + 1) * 3);
  const idx: number[] = [];
  for (let j = 0; j <= LAT; j++)
    for (let i = 0; i <= LON; i++) {
      const p = surf((i / LON) * Math.PI * 2 - Math.PI, -Math.PI / 2 + (j / LAT) * Math.PI);
      pos.set(p, (j * (LON + 1) + i) * 3);
    }
  for (let j = 0; j < LAT; j++)
    for (let i = 0; i < LON; i++) {
      const a = j * (LON + 1) + i, b = a + 1, c = a + LON + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const nor = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) {
      nor[v] += n[0];
      nor[v + 1] += n[1];
      nor[v + 2] += n[2];
    }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l;
    nor[i + 1] /= l;
    nor[i + 2] /= l;
  }
  return { pos, nor, idx: new Uint16Array(idx) };
}

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  st.cam.dist = 8.2;
  st.goal.dist = 8.2;
  st.cam.ty = 0.7;
  st.goal.pitch = 0.12;
  st.goal.yaw = 0.0;
  const H = buildHead();
  const geom = new Geometry(st.gl, { position: { size: 3, data: H.pos }, normal: { size: 3, data: H.nor }, uv: { size: 2, data: new Float32Array((LON + 1) * (LAT + 1) * 2) }, index: { data: H.idx } });
  const root = new Transform();
  root.setParent(st.scene);
  root.position.y = 0.9;
  const skin = st.lit(geom, { color: [0.66, 0.5, 0.4], rough: 0.62, spec: 0.3, rim: 0.12 }, root);
  // a plain stand-in face: eyeballs and brows, so it reads as a person without being anyone
  [-1, 1].forEach((sd) => {
    const [ex, ey, ez] = surf(sd * 0.42, 0.2);
    const eye = st.lit(st.geo.sphere(0.078, 18), { color: [0.93, 0.92, 0.9], rough: 0.2, spec: 0.9, rim: 0 }, root);
    eye.position.set(ex, ey, ez - 0.03);
    const iris = st.lit(st.geo.sphere(0.042, 16), { color: [0.08, 0.05, 0.04], rough: 0.1, spec: 1, rim: 0 }, root);
    iris.position.set(ex, ey, ez + 0.04);
    const brow = st.lit(st.geo.box(0.3, 0.045, 0.06), { color: [0.07, 0.055, 0.05], rough: 0.8, rim: 0 }, root);
    brow.position.set(ex, ey + 0.17, ez + 0.0);
    brow.rotation.z = sd * -0.1;
  });
  // neck and a bust with a dark collarless shirt, so the head sits on a person and not a post
  const neck = st.lit(st.geo.cyl(0.36, 0.42, 1.0, 26), { color: [0.62, 0.45, 0.35], rough: 0.55, spec: 0.25, rim: 0.1 }, root);
  neck.position.y = -1.3;
  const bust = st.lit(st.geo.lathe([[0.001, -2.55], [1.7, -2.55], [1.95, -2.2], [1.7, -1.85], [0.95, -1.62], [0.46, -1.5], [0.4, -1.4]], 36), { color: [0.16, 0.17, 0.2], rough: 0.9, spec: 0.1, rim: 0 }, root);
  bust.scale.set(1, 1, 0.55);
  const earL = st.lit(st.geo.sphere(0.13, 12), { color: [0.62, 0.45, 0.35], rough: 0.55 }, root);
  earL.position.set(-0.82, 0.0, -0.05);
  earL.scale.set(0.45, 1.1, 0.8);
  const earR = st.lit(st.geo.sphere(0.13, 12), { color: [0.62, 0.45, 0.35], rough: 0.55 }, root);
  earR.position.set(0.82, 0.0, -0.05);
  earR.scale.set(0.45, 1.1, 0.8);
  // wireframe overlay, parented to the head so it turns with it
  const wire = st.lines(LON * LAT * 2 + 10, { color: ctx.col.sig, opacity: 0.12 });
  for (let j = 0; j <= LAT; j += 1)
    for (let i = 0; i < LON; i += 1) {
      const a = (j * (LON + 1) + i) * 3, b = a + 3;
      const s = 1.004;
      if (j % 2 === 0) wire.seg(H.pos[a] * s, H.pos[a + 1] * s, H.pos[a + 2] * s, H.pos[b] * s, H.pos[b + 1] * s, H.pos[b + 2] * s);
      if (j < LAT && i % 2 === 0) {
        const c = a + (LON + 1) * 3;
        wire.seg(H.pos[a] * s, H.pos[a + 1] * s, H.pos[a + 2] * s, H.pos[c] * s, H.pos[c + 1] * s, H.pos[c + 2] * s);
      }
    }
  wire.flush();
  wire.mesh.setParent(root);
  const seam = st.lines(130, { color: ctx.col.warn, opacity: 1 });
  seam.mesh.setParent(root);
  const scan = st.lines(80, { color: ctx.col.sig, opacity: 0.9 });
  scan.mesh.setParent(root);

  // heat points sit on the face surface
  const N = 900;
  const pts = st.points(N, 3.4);
  pts.mesh.setParent(root);
  const spots: { lon: number; lat: number }[] = [];
  for (let i = 0; i < N; i++) spots.push({ lon: (hash(i) - 0.5) * 2.4, lat: -0.9 + hash(i + 700) * 1.7 });
  spots.forEach((s, i) => pts.pos.set(surf(s.lon, s.lat).map((v) => v * 1.012) as number[], i * 3));
  st.blob(3.2, 0.5).position.y = -1.65;

  let fake = true;
  let stage = 0, t0 = 0, time = 0, flip = 0;
  let score = 0.5;
  const sigc = ctx.col.sig, warnc = ctx.col.warn;
  const heat = (lon: number, lat: number) => {
    if (!fake) return 0.12 * g(lat, 0.1, 0.5);
    const ring = Math.abs(Math.hypot(lon / 0.95, (lat - 0.05) / 0.62) - 1);
    const jaw = g(lat, -0.5, 0.05) * g(lon, 0, 0.7);
    const eyes = g(lat, 0.22, 0.03) * (g(lon, 0.4, 0.04) + g(lon, -0.4, 0.04));
    return Math.min(1, g(ring, 0, 0.012) * 0.85 + jaw * 0.9 + eyes * 0.9);
  };
  const typed = (s: string, k: number) => s.slice(0, Math.floor(Math.min(1, Math.max(0, k)) * s.length));

  ctx.action("flip", "Swap subject", () => {
    fake = !fake;
    flip = time;
    ctx.log(fake ? "subject: manipulated frame" : "subject: real frame");
  });

  return {
    dwell: 10,
    resize: () => st.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      flip = time;
      ctx.log(["benchmark: SBI, AltFreezing, Face Warping vs high-quality fakes", "CLIP encoder + Dual-DB router scores the frame", "BLIP-2 / LLaVA-Mini write why it looks manipulated", "DeepfakeJudge scores each explanation"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      if (stage >= 1 && stage <= 3 && t - flip > 5) {
        fake = !fake;
        flip = t;
      }
      root.rotation.y = Math.sin(t * 0.45) * 0.26;
      root.rotation.x = Math.sin(t * 0.3) * 0.04;

      // heat colours
      for (let i = 0; i < N; i++) {
        const s = spots[i];
        const h = stage >= 1 ? heat(s.lon, s.lat) * Math.min(1, (t - flip) * 1.4) : 0;
        const a = stage === 0 ? 0.0 : 0.25 + h * 0.75;
        const hot = h > 0.45 ? (h - 0.45) / 0.55 : 0;
        pts.col[i * 3] = (sigc[0] * (1 - hot) + warnc[0] * hot) * a;
        pts.col[i * 3 + 1] = (sigc[1] * (1 - hot) + warnc[1] * hot) * a;
        pts.col[i * 3 + 2] = (sigc[2] * (1 - hot) + warnc[2] * hot) * a;
      }
      pts.push();

      // scan band, a ring that moves up the head
      scan.clear();
      const sy = Math.sin(((t * 0.35) % 1) * Math.PI * 2 - Math.PI / 2);
      if (stage === 0 || stage === 1) {
        const lat = Math.asin(sy * 0.9);
        const ring: number[][] = [];
        for (let k = 0; k <= 48; k++) ring.push(surf((k / 48) * Math.PI * 2 - Math.PI, lat).map((v) => v * 1.02));
        scan.poly(ring);
      }
      scan.flush();

      // seam where a swapped face is blended in
      seam.clear();
      if (fake && stage >= 1) {
        const loop: number[][] = [];
        for (let k = 0; k <= 64; k++) {
          const a = (k / 64) * Math.PI * 2;
          loop.push(surf(0.95 * Math.cos(a), 0.05 + 0.62 * Math.sin(a)).map((v) => v * 1.02));
        }
        seam.poly(loop);
      }
      seam.flush();

      // verdict needle moves toward the target score
      const target = stage === 0 ? 0.5 : fake ? 0.94 : 0.06;
      score += (target - score) * Math.min(1, dt * 2.2);

            st.render(dt, t, false);

      const p = (lon: number, lat: number, s = 1.02) => {
        const q = surf(lon, lat);
        const c = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y);
        return st.project(q[0] * s * c + q[2] * s * sn, q[1] * s + root.position.y, -q[0] * s * sn + q[2] * s * c);
      };
      if (stage === 1) {
        const a = p(0, 0.72);
        if (a.ok) ctx.label("v", a.x - 38, a.y - 30, fake ? `P(fake) ${score.toFixed(2)}` : `P(fake) ${score.toFixed(2)}`, fake ? "lbl--warn" : "lbl--sig");
        const b = p(0.6, -0.3);
        if (b.ok) ctx.label("r", b.x + 30, b.y, fake ? "router: fake-db" : "router: real-db", "");
      }
      if (stage === 2 && fake) {
        const notes: [number, number, string, number][] = [
          [0.9, -0.1, "blending boundary runs along the cheek and jaw", 0.2],
          [0.45, 0.24, "eye reflections disagree between the two eyes", 2.4],
          [-0.2, -0.45, "skin texture is smoother here than at the neck", 4.4],
        ];
        notes.forEach(([lon, lat, text, at], i) => {
          const q = p(lon, lat);
          if (q.ok && lt > at) ctx.label(`n${i}`, q.x + (lon > 0 ? 36 : -226), q.y - 8, typed(text, (lt - at) / 1.6), "lbl--note");
        });
      }
      if (stage === 2 && !fake) {
        const q = p(0, 0.5);
        if (q.ok) ctx.label("ok", q.x + 40, q.y, typed("no blending boundary, texture consistent across the face", (t - flip - 0.5) / 1.6), "lbl--note");
      }

      if (stage === 0) {
        for (const [i, n] of ["SBI", "AltFreezing", "Face Warping Detection"].entries()) ctx.read(`b${i}`, n, "near chance on HiDF", 50, true);
        ctx.read("n", "Trained on", "FF++, Celeb-DF-v2");
      } else if (stage === 1) {
        ctx.read("s", "P(fake)", score.toFixed(2), score * 100, score > 0.5);
        ctx.read("sb", "Subject", fake ? "manipulated" : "real", undefined, fake);
        ctx.read("rt", "Dual-DB router", fake ? "fake-db" : "real-db");
      } else if (stage === 2) {
        ctx.read("vl", "Explainer", "BLIP-2 T5-XL / LLaVA-Mini");
        ctx.read("sz", "Size vs prior VLMs", ">80% smaller", 19);
      } else {
        const cands: [string, boolean][] = [["boundary along the jaw", fake], ["lighting direction mismatch", false], ["eye reflections disagree", fake]];
        cands.forEach(([n, ok], i) => ctx.read(`j${i}`, n, ok ? "faithful" : "not supported", ok ? 100 : 15, !ok));
      }
    },
    dispose: () => st.dispose(),
  };
};
export default make;
