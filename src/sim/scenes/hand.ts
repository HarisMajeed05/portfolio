// GestVox: a 21-landmark hand skeleton driven by forward kinematics, a mock screen it controls, then voice mode.
// The hand moves through the project's gesture set on a loop. Recognition here is read straight from the pose,
// which is what the landmark classifier does with real MediaPipe output.
import { Transform } from "ogl";
import { createStage } from "../gl3d";
import { between } from "../figure";
import type { V } from "../figure";
import type { Factory } from "../mount";
import { hash } from "../c2d";

// curl per finger (thumb, index, middle, ring, pinky), 0 = straight, 1 = fully curled
const GEST: { id: string; curl: number[]; act: string; move?: boolean }[] = [
  { id: "open palm", curl: [0, 0, 0, 0, 0], act: "move cursor", move: true },
  { id: "point", curl: [0.8, 0, 1, 1, 1], act: "cursor follows index", move: true },
  { id: "pinch", curl: [0.55, 0.5, 0.1, 0.1, 0.1], act: "left click" },
  { id: "two fingers", curl: [0.9, 0, 0, 1, 1], act: "scroll" },
  { id: "thumbs up", curl: [0, 1, 1, 1, 1], act: "volume up" },
  { id: "fist", curl: [1, 1, 1, 1, 1], act: "voice mode" },
];
const BASE: V[] = [[0.27, 0.42, 0], [0.09, 0.46, 0], [-0.09, 0.44, 0], [-0.26, 0.38, 0]];
const LEN = [[0.42, 0.24, 0.2], [0.46, 0.26, 0.2], [0.42, 0.24, 0.19], [0.32, 0.19, 0.17]];
const CONN: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

function joints(curl: number[]): V[] {
  const J: V[] = [[0, -0.55, 0]];
  // thumb: in-plane rotation toward the palm
  let p: V = [0.4, -0.25, 0.02];
  J.push(p);
  let a = 0.85;
  [0.3, 0.27, 0.24].forEach((l, i) => {
    a -= curl[0] * (i === 0 ? 0.5 : 0.8);
    p = [p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l, p[2] + curl[0] * 0.08];
    J.push(p);
  });
  for (let f = 0; f < 4; f++) {
    const c = curl[f + 1];
    let q: V = [...BASE[f]] as V;
    J.push(q);
    let th = 0;
    LEN[f].forEach((l, i) => {
      th += c * [1.3, 1.45, 1.1][i];
      q = [q[0] - (f - 1.5) * 0.012, q[1] + Math.cos(th) * l, q[2] + Math.sin(th) * l];
      J.push(q);
    });
  }
  return J;
}

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  st.cam.dist = 8;
  st.goal.dist = 8;
  st.cam.ty = 0.6;
  st.cam.tx = -0.6;
  st.goal.yaw = 0.25;
  st.goal.pitch = 0.2;
  st.grid(14, 1, [0.5, 0.58, 0.56], 0.3);
  const root = new Transform();
  root.setParent(st.scene);
  root.position.set(1.7, 0.9, 0);
  const skinC: [number, number, number] = [0.8, 0.6, 0.5];
  const skinM = { rough: 0.5, spec: 0.35, rim: 0.12 };
  // the palm is a rounded, slightly flattened mass with a thumb pad, and the wrist runs into a sleeve
  const palm = st.lit(st.geo.sphere(1, 28), { color: skinC, ...skinM }, root);
  palm.scale.set(0.37, 0.52, 0.15);
  palm.position.set(0.0, -0.06, -0.03);
  const pad = st.lit(st.geo.sphere(1, 20), { color: skinC, ...skinM }, root);
  pad.scale.set(0.17, 0.25, 0.13);
  pad.position.set(0.21, -0.3, 0.02);
  pad.rotation.z = -0.5;
  const forearm = st.lit(st.geo.cyl(0.2, 0.26, 1.3, 24), { color: skinC, ...skinM }, root);
  forearm.position.set(0, -1.15, -0.05);
  const sleeve = st.lit(st.geo.cyl(0.3, 0.34, 1.0, 28), { color: [0.14, 0.16, 0.2], rough: 0.9, spec: 0.08, rim: 0.2 }, root);
  sleeve.position.set(0, -1.62, -0.05);
  // radius of every bone at its base and tip, by its index in CONN. The links across the palm stay hidden inside it
  const RAD: Record<number, [number, number]> = {
    0: [0.1, 0.09], 1: [0.088, 0.078], 2: [0.078, 0.066], 3: [0.066, 0.056],
    5: [0.086, 0.074], 6: [0.074, 0.066], 7: [0.066, 0.057],
    9: [0.088, 0.076], 10: [0.076, 0.067], 11: [0.067, 0.058],
    13: [0.082, 0.071], 14: [0.071, 0.063], 15: [0.063, 0.055],
    17: [0.072, 0.062], 18: [0.062, 0.055], 19: [0.055, 0.048],
  };
  const bones = CONN.map((_, i) => {
    const r = RAD[i];
    const m = st.lit(st.geo.cyl(r ? r[1] : 0.05, r ? r[0] : 0.05, 1, 16), { color: skinC, ...skinM }, root);
    m.visible = !!r;
    return m;
  });
  const joint = Array.from({ length: 21 }, (_, i) => {
    const tip = i > 0 && i % 4 === 0;
    return st.lit(st.geo.sphere(tip ? 0.06 : 0.074, 14), { color: skinC, ...skinM }, root);
  });
  // nails on the back of each fingertip
  const nails = [4, 8, 12, 16, 20].map(() => {
    const n = st.lit(st.geo.sphere(0.04, 10), { color: [0.9, 0.72, 0.66], rough: 0.25, spec: 0.8, rim: 0 }, root);
    n.scale.set(1, 1.3, 0.35);
    return n;
  });
  const lmk = Array.from({ length: 21 }, () => st.lit(st.geo.sphere(0.05, 8), { color: ctx.col.sig, emis: [0.2, 0.5, 0.4], rim: 0 }, root));
  st.accent.push(...lmk);
  const ov = st.lines(40, { color: ctx.col.sig, opacity: 0.95 });
  ov.mesh.setParent(root);
  const box = st.lines(12, { color: ctx.col.sig, opacity: 0.9 });
  box.mesh.setParent(root);

  // the screen the hand controls
  const scr = new Transform();
  scr.setParent(st.scene);
  scr.position.set(-3.4, 1.7, -0.6);
  scr.rotation.y = 0.55;
  const frame = st.lit(st.geo.box(3.7, 2.4, 0.1), { color: [0.1, 0.11, 0.12], rough: 0.35, spec: 0.5, rim: 0.2, metal: 0.4 }, scr);
  const face = st.lit(st.geo.box(3.5, 2.2, 0.02), { color: [0.1, 0.14, 0.16], emis: [0.07, 0.1, 0.11], rim: 0, cast: false }, scr);
  face.position.z = 0.055;
  const list: ReturnType<typeof st.lit>[] = [];
  for (let i = 0; i < 6; i++) {
    const b = st.lit(st.geo.box(2.4 - (i % 3) * 0.4, 0.14, 0.02), { color: [0.2, 0.25, 0.26], rim: 0 }, scr);
    b.position.set(-0.3, 0.8 - i * 0.28, 0.075);
    list.push(b);
  }
  const click = st.lit(st.geo.cyl(0.22, 0.22, 0.01, 24), { color: ctx.col.sig, opacity: 0.0, emis: [0.2, 0.5, 0.4], rim: 0 }, scr);
  click.rotation.x = Math.PI / 2;
  const cur = st.lit(st.geo.box(0.14, 0.14, 0.03), { color: ctx.col.sig, emis: [0.3, 0.7, 0.6], rim: 0 }, scr);
  cur.rotation.z = Math.PI / 4;
  const vol = [0, 1, 2, 3, 4].map((i) => {
    const b = st.lit(st.geo.box(0.07, 0.1 + i * 0.07, 0.02), { color: [0.2, 0.25, 0.26], rim: 0 }, scr);
    b.position.set(1.4 + i * 0.1, -0.85 + (0.1 + i * 0.07) / 2, 0.075);
    return b;
  });
  st.accent.push(click, cur);
  const wave = Array.from({ length: 20 }, (_, i) => {
    const b = st.lit(st.geo.box(0.06, 1, 0.06), { color: ctx.col.sig, emis: [0.1, 0.3, 0.25], rim: 0 });
    b.position.set(-1.2 + i * 0.1, 3.2, 0);
    return b;
  });
  st.accent.push(...wave);

  let stage = 0, t0 = 0, time = 0;
  let gi = 0, gt = 0;
  const curl = [0, 0, 0, 0, 0];
  let lastClick = -9;
  let scroll = 0, volN = 2;
  const typed = (s: string, k: number) => s.slice(0, Math.floor(Math.min(1, Math.max(0, k)) * s.length));
  const sigc = ctx.col.sig;
  ctx.action("next", "Next gesture", () => ((gi = (gi + 1) % GEST.length), (gt = 0)));

  return {
    dwell: 12,
    resize: () => st.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      if (i >= 2) gi = 5;
      else gi = 0;
      gt = 0;
      ctx.log(["MediaPipe: 21 hand landmarks per frame", "a dozen gestures drive cursor, clicks, scroll, media", "a fist switches to voice mode", "Whisper hears it, an LLM picks a tool", "voice login and spoken confirmation gate it"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      gt += dt;
      if (stage < 2 && gt > 2.4) {
        gi = (gi + 1) % GEST.length;
        gt = 0;
        if (stage === 1) ctx.log(`gesture: ${GEST[gi].id}  ->  ${GEST[gi].act}`);
      }
      const G = GEST[gi];
      const k = 1 - Math.exp(-dt * 9);
      for (let i = 0; i < 5; i++) curl[i] += (G.curl[i] - curl[i]) * k;
      const J = joints(curl);
      // hand pose: drifts around, thumbs up turns the hand
      const wob = G.move ? Math.sin(t * 1.2) : 0;
      root.position.x = 1.7 + wob * 0.6;
      root.position.y = 0.9 + (G.move ? Math.cos(t * 1.7) * 0.25 : 0) + (G.id === "two fingers" ? Math.sin(t * 3) * 0.2 : 0);
      root.rotation.y = -0.25 + Math.sin(t * 0.6) * 0.18 + (G.id === "thumbs up" ? -0.5 : 0);
      root.rotation.x = G.id === "fist" ? 0.1 : -0.12;
      root.rotation.z = G.id === "thumbs up" ? -0.4 : 0;

      CONN.forEach(([a, b], i) => {
        if (RAD[i]) between(bones[i], J[a], J[b]);
      });
      [4, 8, 12, 16, 20].forEach((k, i) => {
        const tp = J[k], pv = J[k - 1];
        const d: V = [tp[0] - pv[0], tp[1] - pv[1], tp[2] - pv[2]];
        nails[i].position.set(tp[0] - d[0] * 0.15, tp[1] - d[1] * 0.15, tp[2] - 0.045);
      });
      J.forEach((p, i) => {
        joint[i].position.set(...p);
        lmk[i].position.set(p[0], p[1], p[2] + 0.04);
        lmk[i].scale.set(stage <= 1 || stage >= 3 ? 1 : 0.0001, 1, 1);
        lmk[i].scale.set(...(stage <= 1 ? [1, 1, 1] : [0.0001, 0.0001, 0.0001]) as V);
      });
      ov.clear();
      if (stage <= 1) for (const [a, b] of CONN) ov.seg(J[a][0], J[a][1], J[a][2] + 0.05, J[b][0], J[b][1], J[b][2] + 0.05);
      ov.flush();
      box.clear();
      if (stage <= 1) {
        const xs = J.map((p) => p[0]), ys = J.map((p) => p[1]);
        const x0 = Math.min(...xs) - 0.12, x1 = Math.max(...xs) + 0.12, y0 = Math.min(...ys) - 0.12, y1 = Math.max(...ys) + 0.12;
        box.poly([[x0, y0, 0.08], [x1, y0, 0.08], [x1, y1, 0.08], [x0, y1, 0.08]], true);
      }
      box.flush();

      // the mock screen reacts to what the hand does
      const idx = J[8];
      const wx = root.position.x - 1.7, wy = root.position.y - 0.9;
      const cx = G.id === "point" ? (idx[0] * 0.5 + wx * 0.6) : wx * 0.8;
      const cy = G.id === "point" ? (idx[1] * 0.3 + wy * 0.6) : wy * 0.6;
      cur.position.set(Math.max(-1.6, Math.min(1.6, cx * 1.5)), Math.max(-1, Math.min(1, cy * 1.2 + 0.1)), 0.09);
      if (G.id === "pinch" && gt > 0.6 && t - lastClick > 1.5) {
        lastClick = t;
        if (stage === 1) ctx.log("left click");
      }
      const cl = Math.max(0, 1 - (t - lastClick) * 2);
      click.position.copy(cur.position);
      st.u(click).uOpacity.value = cl * 0.6;
      click.scale.set(1 + (1 - cl) * 0.8, 1, 1 + (1 - cl) * 0.8);
      if (G.id === "two fingers") scroll += dt * (Math.sin(t * 3) > 0 ? 1 : -1) * 0.5;
      scroll = Math.max(-0.3, Math.min(0.3, scroll));
      list.forEach((b, i) => (b.position.y = 0.8 - i * 0.28 + scroll));
      if (G.id === "thumbs up" && gt > 0.5 && gt - dt <= 0.5) volN = Math.min(5, volN + 1);
      if (G.id === "open palm" && gt < dt) volN = 2;
      vol.forEach((b, i) => st.u(b).uColor.value = i < volN ? sigc : [0.2, 0.25, 0.26]);

      // voice waveform floats above the hand once the fist switches mode
      const talking = stage >= 2 && lt > 1.2 && stage < 4 || (stage === 4 && lt > 0.8 && lt < 4);
      wave.forEach((b, i) => {
        const a = talking ? 0.15 + Math.abs(Math.sin(t * 7 + i * 0.7) * Math.sin(t * 2.3 + i * 0.3)) * 0.9 : 0.04;
        b.scale.y = a;
        b.position.y = 3.1 + a / 2;
        b.position.x = 1.7 - 1 + i * 0.105;
      });

      st.render(dt, t);

      const wp = st.project(root.position.x, root.position.y + 1.1, 0);
      if (stage <= 1 && wp.ok) {
        ctx.label("g", wp.x - 40, wp.y - 8, `${G.id}  ${(0.93 + hash(gi + Math.floor(t)) * 0.06).toFixed(2)}`, "lbl--sig");
        ctx.label("a", wp.x - 40, wp.y + 14, `-> ${G.act}`, "");
      }
      const wv = st.project(root.position.x, 3.5, 0);
      if (stage >= 2 && wv.ok) {
        const line =
          stage === 2 ? (lt > 1.2 ? "voice mode on, listening" : "fist held")
          : stage === 3 ? (lt > 1 ? `"${typed("open notepad and write meeting notes", (lt - 1) / 2.2)}"` : "listening")
          : lt < 4 ? "voice login: matching the speaker" : "";
        if (line) ctx.label("v", wv.x - 90, wv.y - 10, line, "lbl--sig");
        if (stage === 3 && lt > 3.6) ctx.label("t", wv.x - 90, wv.y + 14, '{ "tool": "open_app", "name": "notepad" }', "");
        if (stage === 2 && lt > 2.2) ctx.label("l", wv.x - 90, wv.y + 14, "language: en  (per utterance)", "");
        if (stage === 4 && lt > 3.6) ctx.label("ok", wv.x - 90, wv.y - 10, "speaker matched, access granted", "lbl--sig");
        if (stage === 4 && lt > 5.4) ctx.label("del", wv.x - 90, wv.y + 14, lt > 7.6 ? "confirmed by voice: executing" : '"delete downloads"  say yes to confirm', lt > 7.6 ? "lbl--sig" : "lbl--warn");
      }

      if (stage <= 1) {
        ctx.read("lm", "Landmarks", "21 per frame");
        ctx.read("ge", "Gesture", G.id);
        ctx.read("ac", "Action", G.act);
        ctx.read("cf", "Confidence", (0.93 + hash(gi + Math.floor(t)) * 0.06).toFixed(2), 96);
      } else {
        ctx.read("md", "Mode", stage === 2 ? "voice" : "voice + tools");
        if (stage === 3) ctx.read("tl", "Tool call", lt > 3.6 ? "open_app" : "...");
        if (stage === 4) {
          ctx.read("sp", "Speaker check", lt > 3.6 ? "match" : "checking");
          ctx.read("cf", "Destructive command", lt > 7.6 ? "confirmed" : lt > 5.4 ? "needs yes" : "none", undefined, lt > 5.4 && lt < 7.6);
        }
      }
    },
    dispose: () => st.dispose(),
  };
};
export default make;
