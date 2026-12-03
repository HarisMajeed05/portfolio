// Rice grain grading: grains ride a belt under an inspection gate. Each one is cropped, described by DINOv2-style features,
// graded Full, Broken, Rejected, Weak or Fatty, and pushed into its bin. The grain stream is random but the pipeline is the project's.
import { Geometry } from "ogl";
import { createStage } from "../gl3d";
import type { Factory } from "../mount";
import { hash } from "../c2d";

const CLS = [
  { n: "Full", c: [0.92, 0.9, 0.8], s: [0.46, 0.1, 0.1], w: 0.5 },
  { n: "Broken", c: [0.82, 0.8, 0.72], s: [0.2, 0.1, 0.1], w: 0.18 },
  { n: "Rejected", c: [0.3, 0.2, 0.1], s: [0.44, 0.1, 0.1], w: 0.1 },
  { n: "Weak", c: [0.95, 0.94, 0.9], s: [0.36, 0.07, 0.07], w: 0.12 },
  { n: "Fatty", c: [0.86, 0.72, 0.28], s: [0.3, 0.15, 0.15], w: 0.1 },
] as const;
const VARIETY = ["variety A", "variety B", "variety C"];
const BIN = [[7, 0], [2.4, 2.5], [2.4, -2.5], [4.6, 2.5], [4.6, -2.5]];
const GATE = 0;

type Gr = { m: ReturnType<ReturnType<typeof createStage>["lit"]>; cls: number; x: number; z: number; yaw: number; state: 0 | 1 | 2; vz: number; id: number; v: number; y: number };

// a rice grain: long, slightly flattened, pointed at both ends. Built along x with half length 1 and half width 1,
// then scaled per class, so a broken grain is just a short one.
function grainGeometry(gl: WebGL2RenderingContext | WebGLRenderingContext) {
  const N = 16, M = 10;
  const pos = new Float32Array((N + 1) * (M + 1) * 3);
  const nor = new Float32Array(pos.length);
  const uv = new Float32Array((N + 1) * (M + 1) * 2);
  const idx: number[] = [];
  const rad = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.4)), 0.55) * (1 - 0.05 * t);
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 - 1;
    const r = rad(t);
    const dr = (rad(Math.min(1, t + 0.01)) - rad(Math.max(-1, t - 0.01))) / 0.02;
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const o = (i * (M + 1) + j) * 3;
      pos[o] = t;
      pos[o + 1] = Math.cos(a) * r * 0.92;
      pos[o + 2] = Math.sin(a) * r;
      const nx = -dr * 0.3, ny = Math.cos(a), nz = Math.sin(a);
      const l = Math.hypot(nx, ny, nz) || 1;
      nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = nz / l;
      uv[(i * (M + 1) + j) * 2] = i / N;
      uv[(i * (M + 1) + j) * 2 + 1] = j / M;
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  return new Geometry(gl as WebGL2RenderingContext, { position: { size: 3, data: pos }, normal: { size: 3, data: nor }, uv: { size: 2, data: uv }, index: { data: new Uint16Array(idx) } });
}

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  st.cam.dist = 12.5;
  st.goal.dist = 12.5;
  st.goal.pitch = 0.62;
  st.goal.yaw = 0.35;
  st.cam.tx = 1.4;
  st.cam.ty = 0;
  const steel = { metal: 1, rough: 0.32, spec: 0.8, rim: 0.05 };
  const ground = st.lit(st.geo.box(30, 0.1, 18), { color: [0.42, 0.45, 0.46], rough: 0.5, spec: 0.3, rim: 0, tiles: 0.6, cast: false });
  ground.position.set(0, -0.62, 0);
  // belt: black ribbed rubber between steel rails, on rollers, standing on legs
  const belt = st.lit(st.geo.box(15, 0.1, 3.3), { color: [0.07, 0.075, 0.08], rough: 0.85, spec: 0.12, rim: 0 });
  belt.position.set(0.5, -0.05, 0);
  [-1.72, 1.72].forEach((z) => {
    const rail = st.lit(st.geo.box(15.2, 0.22, 0.1), { color: [0.78, 0.8, 0.82], ...steel });
    rail.position.set(0.5, 0.02, z);
  });
  [-7.0, 8.0].forEach((x) => {
    const roller = st.lit(st.geo.cyl(0.16, 0.16, 3.34, 24), { color: [0.7, 0.72, 0.74], ...steel });
    roller.rotation.x = Math.PI / 2;
    roller.position.set(x, -0.1, 0);
  });
  [-6, -1, 4, 8.2].forEach((x) =>
    [-1.55, 1.55].forEach((z) => {
      const leg = st.lit(st.geo.box(0.14, 0.62, 0.14), { color: [0.7, 0.72, 0.74], ...steel });
      leg.position.set(x, -0.36, z);
    })
  );
  const slats = st.lines(60, { color: [0.6, 0.66, 0.64], opacity: 0.08 });
  // inspection station: a steel portal with a camera and two light bars looking straight down at the belt
  [-1.9, 1.9].forEach((z) => {
    const p = st.lit(st.geo.box(0.22, 1.8, 0.22), { color: [0.78, 0.8, 0.82], ...steel });
    p.position.set(GATE, 0.85, z);
  });
  const beam = st.lit(st.geo.box(0.34, 0.26, 4.1), { color: [0.78, 0.8, 0.82], ...steel });
  beam.position.set(GATE, 1.68, 0);
  const camBody = st.lit(st.geo.box(0.34, 0.3, 0.46), { color: [0.1, 0.11, 0.12], rough: 0.4, spec: 0.5, rim: 0.1 });
  camBody.position.set(GATE, 1.38, 0);
  const lens = st.lit(st.geo.cyl(0.11, 0.13, 0.12, 22), { color: [0.02, 0.025, 0.03], rough: 0.08, spec: 1, rim: 0.1 });
  lens.position.set(GATE, 1.19, 0);
  [-0.85, 0.85].forEach((z) => {
    const bar = st.lit(st.geo.box(0.12, 0.08, 1.1), { color: [0.95, 0.97, 1], emis: [1, 1, 1], rim: 0, cast: false });
    bar.position.set(GATE, 1.46, z);
  });
  // the glowing line the camera reads
  const scanL = st.lines(6, { color: ctx.col.sig, opacity: 1 });
  const bins = BIN.map(([x, z], i) => {
    const w = i === 0 ? 1.5 : 1.5, d = i === 0 ? 3 : 1.4;
    const outer = st.lit(st.geo.box(w, 0.7, d), { color: [0.78, 0.8, 0.82], ...steel, rough: 0.4 });
    outer.position.set(x, -0.27, z);
    const inner = st.lit(st.geo.box(w - 0.14, 0.04, d - 0.14), { color: [0.04, 0.045, 0.05], rough: 0.9, rim: 0, cast: false });
    inner.position.set(x, 0.085, z);
    return outer;
  });
  void bins;
  const grains: Gr[] = [];
  let nextId = 1, spawnT = 0, stage = 0, t0 = 0, time = 0;
  const counts = [0, 0, 0, 0, 0];
  const vcounts = [0, 0, 0];
  const pick = () => {
    let r = hash(nextId * 3.7);
    for (let i = 0; i < CLS.length; i++) {
      r -= CLS[i].w;
      if (r <= 0) return i;
    }
    return 0;
  };
  const setCls = (g: Gr, c: number) => {
    g.cls = c;
    const u = st.u(g.m);
    u.uColor.value = CLS[c].c as unknown as number[];
    u.uRough.value = [0.32, 0.45, 0.6, 0.88, 0.28][c];
    g.m.scale.set(CLS[c].s[0] * 1.5, CLS[c].s[1] * 1.5, CLS[c].s[2] * 1.5);
  };
  const gGeo = grainGeometry(st.gl);
  for (let i = 0; i < 46; i++) {
    const m = st.lit(gGeo, { color: [0.9, 0.88, 0.8], rim: 0.1, spec: 0.6, rough: 0.4 });
    m.visible = false;
    const g: Gr = { m, cls: 0, x: 0, z: 0, yaw: 0, state: 0, vz: 0, id: 0, v: 0, y: 0.05 };
    grains.push(g);
  }
  const lines = st.lines(300, { color: ctx.col.sig, opacity: 1 });
  const feat = st.lines(60, { color: ctx.col.sig, opacity: 0.55 });

  return {
    dwell: 10,
    resize: () => st.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["each grain is cropped from the frame", "DINOv2-B: multi-block CLS + mean-pooled features", "residual MLP head grades the crop", "a second classifier names the variety of Full grains"][i]);
    },
    update(dt, t) {
      time = t;
      slats.clear();
      for (let i = 0; i < 28; i++) {
        const x = ((i * 0.55 - t * 1.2) % 15 + 15) % 15 - 7;
        slats.seg(x, 0, -1.7, x, 0, 1.7);
      }
      slats.flush();
      spawnT -= dt;
      if (spawnT <= 0) {
        const g = grains.find((q) => !q.m.visible);
        if (g) {
          spawnT = 0.28 + hash(nextId) * 0.3;
          g.m.visible = true;
          g.x = -7;
          g.z = (hash(nextId + 5) - 0.5) * 2.8;
          g.yaw = hash(nextId + 9) * Math.PI;
          g.state = 0;
          g.vz = 0;
          g.id = nextId;
          g.y = 0.05;
          g.v = Math.floor(hash(nextId + 21) * 3);
          setCls(g, pick());
          nextId++;
        }
      }
      lines.clear();
      feat.clear();
      const tagged: Gr[] = [];
      for (const g of grains) {
        if (!g.m.visible) continue;
        const prev = g.x;
        if (g.state === 0) {
          g.x += dt * 1.25;
          if (prev < GATE && g.x >= GATE) {
            g.state = 1;
            if (stage >= 2) ctx.log(`#${g.id}: ${CLS[g.cls].n}${g.cls === 0 && stage === 3 ? ", " + VARIETY[g.v] : ""}`, g.cls > 0 && g.cls !== 3);
          }
        } else if (g.state === 1) {
          g.x += dt * 1.25;
          // after the gate non-Full grains are pushed to the side, Full ones ride on to the end bin
          const [bx, bz] = BIN[g.cls];
          if (g.cls > 0 && g.x > bx - 1.0) {
            g.z += (bz > 0 ? 1 : -1) * dt * 3.2;
            g.vz = (bz > 0 ? 1 : -1) * dt * 3.2;
            if (Math.abs(g.z) > 1.9) {
              g.y -= dt * 3;
              if (g.y < -0.3) {
                g.state = 2;
                counts[g.cls]++;
                g.m.visible = false;
              }
            }
          } else if (g.cls === 0 && g.x > 6.2) {
            g.y -= dt * 2;
            if (g.y < -0.3) {
              counts[0]++;
              if (g.cls === 0) vcounts[g.v]++;
              g.m.visible = false;
            }
          }
        }
        g.m.position.set(g.x, g.y, g.z);
        g.m.rotation.y = g.yaw + (g.state === 1 && g.cls > 0 ? (g.vz ? g.x * 2 : 0) : 0);
        if (Math.abs(g.x - GATE) < 1.5) tagged.push(g);
        // boxes around the grains near the gate
        if (g.state === 1 && g.x - GATE < 1.4 && g.x > GATE - 0.1 && g.y > 0) {
          const s = CLS[g.cls].s;
          const col = stage >= 2 && g.cls > 0 && g.cls !== 3 ? ctx.col.warn : ctx.col.sig;
          lines.box(g.x, g.y, g.z, s[0] * 2 + 0.2, 0.3, s[0] * 2 * 0.6 + 0.2, col);
        }
        if (stage >= 1 && g.state === 1 && g.x - GATE < 1.2 && g.y > 0) {
          for (let k = -1; k <= 1; k++) {
            feat.seg(g.x + k * 0.22, g.y + 0.01, g.z - 0.4, g.x + k * 0.22, g.y + 0.01, g.z + 0.4);
            feat.seg(g.x - 0.4, g.y + 0.01, g.z + k * 0.2, g.x + 0.4, g.y + 0.01, g.z + k * 0.2);
          }
        }
      }
      lines.flush();
      if (stage === 1) feat.flush();
      else {
        feat.clear();
        feat.flush();
      }
      scanL.clear();
      const sx = GATE + Math.sin(t * 6) * 0.04;
      scanL.seg(sx, 0.02, -1.7, sx, 0.02, 1.7);
      scanL.seg(sx, 1.5, -1.7, sx, 0.02, -1.7);
      scanL.seg(sx, 1.5, 1.7, sx, 0.02, 1.7);
      scanL.flush();
      st.render(dt, t);

      // labels for the grains at the gate
      tagged.filter((g) => g.state === 1 && g.y > 0).slice(0, 3).forEach((g, i) => {
        const p = st.project(g.x, 0.5, g.z);
        if (!p.ok) return;
        const bad = g.cls > 0 && g.cls !== 3;
        const text = stage === 0 ? `crop #${g.id}` : stage === 1 ? "DINOv2-B features" : `${CLS[g.cls].n} ${(0.9 + hash(g.id) * 0.09).toFixed(2)}${stage === 3 && g.cls === 0 ? "  " + VARIETY[g.v] : ""}`;
        ctx.label(`g${i}`, p.x + 8, p.y - 14, text, stage >= 2 && bad ? "lbl--warn" : "lbl--sig");
      });
      BIN.forEach(([x, z], i) => {
        const p = st.project(x, 0.35, z);
        if (p.ok) ctx.label(`b${i}`, p.x - 22, p.y - 6, `${CLS[i].n}  ${counts[i]}`, "lbl--dim");
      });

      const total = counts.reduce((a, b) => a + b, 0) || 1;
      CLS.forEach((c, i) => ctx.read(`c${i}`, c.n, `${counts[i]}`, (counts[i] / total) * 100, i === 2));
      if (stage === 3) ctx.read("vr", "Full by variety", vcounts.join(" / "));
    },
    dispose: () => st.dispose(),
  };
};
export default make;
