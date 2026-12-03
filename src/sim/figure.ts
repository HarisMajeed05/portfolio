// A walking person, built from a skeleton. The skeleton drives the meshes, and the same joints are drawn as the
// pose overlay in the simulations, so the pose you see is the pose the model is standing in.
import { Transform, Quat, Vec3, Mesh } from "ogl";
import type { Stage } from "./gl3d";

export type V = [number, number, number];
export interface Pose {
  head: V; neck: V; shL: V; shR: V; elL: V; elR: V; wrL: V; wrR: V; hip: V; hipL: V; hipR: V; knL: V; knR: V; anL: V; anR: V;
}
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export interface Reach {
  hand: "L" | "R";
  target: V;
  k: number;
}
// x, z on the floor, heading in radians (0 = facing +z), phase of the walk cycle, speed 0..1
export function poseFor(x: number, z: number, heading: number, phase: number, speed: number, reach?: Reach | Reach[]): Pose {
  const rs: Reach[] = Array.isArray(reach) ? reach : reach ? [reach] : [];
  const rk = rs.reduce((m, r) => Math.max(m, r.k), 0);
  const fw: V = [Math.sin(heading), 0, Math.cos(heading)];
  const rt: V = [Math.cos(heading), 0, -Math.sin(heading)];
  const at = (side: number, fwd: number, y: number): V => [x + rt[0] * side + fw[0] * fwd, y, z + rt[2] * side + fw[2] * fwd];
  // a walking body is never rigid: it dips on every step, sways over the planted foot and leans into the stride
  const bob = Math.abs(Math.cos(phase)) * 0.028 * speed;
  const sway = Math.sin(phase) * 0.018 * speed;
  const lean = 0.035 * speed + rk * 0.16; // the body leans in when a hand reaches out
  const hip = at(sway, lean * 0.2, 0.95 - bob);
  const neck = at(sway * 0.6, lean + 0.01, 1.5 - bob);
  const head = at(sway * 0.4, lean + 0.035, 1.69 - bob * 0.8);
  const shL = at(-0.2 + sway * 0.6, lean * 0.7, 1.45 - bob - rk * 0.07), shR = at(0.2 + sway * 0.6, lean * 0.7, 1.45 - bob - rk * 0.07);
  const hipL = at(-0.1 + sway, 0, 0.95 - bob), hipR = at(0.1 + sway, 0, 0.95 - bob);
  const swing = Math.sin(phase) * 0.3 * speed;
  const lift = (p: number) => Math.max(0, Math.cos(p)) * 0.12 * speed;
  const anL = at(-0.1, swing, 0.06 + lift(phase)), anR = at(0.1, -swing, 0.06 + lift(phase + Math.PI));
  const knee = (h: V, a: V, fwd: number): V => add(mix(h, a, 0.5), mul(fw, 0.06 + fwd * 0.12));
  const knL = knee(hipL, anL, Math.max(0, swing)), knR = knee(hipR, anR, Math.max(0, -swing));
  const arm = (sh: V, side: number, sw: number, r?: Reach): [V, V] => {
    const rest = at(side * 0.22, sw, 0.82);
    const base = 0.335;
    let wr = rest;
    if (r && r.k > 0) wr = mix(rest, r.target, r.k);
    const d = sub(wr, sh);
    const l = Math.min(len(d), base * 2 - 0.02);
    const dir = mul(d, 1 / (len(d) || 1));
    wr = add(sh, mul(dir, l));
    const mid = mix(sh, wr, 0.5);
    const h = Math.sqrt(Math.max(0, base * base - (l / 2) * (l / 2)));
    const el = add(mid, add(mul([0, -1, 0], h * 0.8), mul(rt, side * h * 0.45)));
    return [el, wr];
  };
  const [elL, wrL] = arm(shL, -1, -swing * 0.7, rs.find((r) => r.hand === "L"));
  const [elR, wrR] = arm(shR, 1, swing * 0.7, rs.find((r) => r.hand === "R"));
  return { head, neck, shL, shR, elL, elR, wrL, wrR, hip, hipL, hipR, knL, knR, anL, anR };
}

// the bones, as pairs of joint names, used for the skeleton overlay
export const BONES: [keyof Pose, keyof Pose][] = [
  ["head", "neck"], ["neck", "shL"], ["neck", "shR"], ["shL", "elL"], ["elL", "wrL"], ["shR", "elR"], ["elR", "wrR"],
  ["neck", "hip"], ["hip", "hipL"], ["hip", "hipR"], ["hipL", "knL"], ["knL", "anL"], ["hipR", "knR"], ["knR", "anR"],
];

const q = new Quat();
const up = new Vec3(0, 1, 0);
function between(m: Mesh, a: V, b: V) {
  const d = sub(b, a);
  const l = len(d) || 1e-4;
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.scale.set(1, l, 1);
  const n: V = [d[0] / l, d[1] / l, d[2] / l];
  const axis = new Vec3(up.y * n[2] - up.z * n[1], up.z * n[0] - up.x * n[2], up.x * n[1] - up.y * n[0]);
  const s = axis.len();
  if (s < 1e-5) q.set(n[1] > 0 ? 0 : 1, 0, 0, n[1] > 0 ? 1 : 0);
  else q.fromAxisAngle(axis.normalize(), Math.acos(Math.max(-1, Math.min(1, n[1]))));
  m.quaternion.copy(q);
}

export interface Outfit {
  skin?: V; // skin tone
  shirt: V; // coat or shirt
  trousers?: V;
  apron?: V | null; // a kitchen apron over the shirt
  glove?: V | null; // nitrile gloves
  cap?: V | null; // hairnet or cap
  hair?: V;
}

const aim = (m: Mesh, d: V) => {
  const l = len(d) || 1;
  const n: V = [d[0] / l, d[1] / l, d[2] / l];
  const axis = new Vec3(up.y * n[2] - up.z * n[1], up.z * n[0] - up.x * n[2], up.x * n[1] - up.y * n[0]);
  if (axis.len() < 1e-5) q.set(n[1] > 0 ? 0 : 1, 0, 0, n[1] > 0 ? 1 : 0);
  else q.fromAxisAngle(axis.normalize(), Math.acos(Math.max(-1, Math.min(1, n[1]))));
  m.quaternion.copy(q);
};

// a person with smooth limbs, joint spheres, a shaped torso, a face, shoes and, if asked, an apron, gloves and a hairnet.
// Heights are in metres, the whole figure is about 1.75 m tall.
export function buildPerson(st: Stage, color: V, shirt: V, outfit: Partial<Outfit> = {}) {
  const o: Outfit = { shirt, skin: color, trousers: [0.17, 0.2, 0.25], apron: null, glove: null, cap: null, hair: [0.07, 0.05, 0.04], ...outfit };
  const skin = o.skin!;
  const root = new Transform();
  root.setParent(st.scene);
  const M = (g: any, c: V, extra: any = {}, parent: Transform = root) => st.lit(g, { color: c, rough: 0.7, spec: 0.2, rim: 0.25, ...extra }, parent);
  const meshes: Mesh[] = [];
  const keep = <T extends Mesh>(m: T) => (meshes.push(m), m);

  // head, with a nose, ears and hair or a hairnet
  const headRoot = new Transform();
  headRoot.setParent(root);
  keep(M(st.geo.sphere(0.1, 22), skin, { rough: 0.55, spec: 0.3 }, headRoot)).scale.set(0.9, 1.13, 1.0);
  const nose = keep(M(st.geo.sphere(0.017, 8), skin, { rough: 0.55 }, headRoot));
  nose.position.set(0, -0.012, 0.098);
  [-1, 1].forEach((sd) => {
    const ear = keep(M(st.geo.sphere(0.022, 8), skin, { rough: 0.6 }, headRoot));
    ear.position.set(sd * 0.09, 0, -0.005);
    ear.scale.set(0.5, 1, 0.8);
    const eye = keep(M(st.geo.sphere(0.012, 8), [0.03, 0.03, 0.035], { rough: 0.2, spec: 1 }, headRoot));
    eye.position.set(sd * 0.036, 0.025, 0.088);
  });
  const hairMesh = keep(M(st.geo.sphere(0.106, 20), o.cap ?? o.hair!, { rough: o.cap ? 0.9 : 0.8, spec: 0.12 }, headRoot));
  hairMesh.scale.set(0.93, 1.1, 1.04);
  hairMesh.position.set(0, 0.022, -0.012);
  const neckM = keep(M(st.geo.cyl(0.042, 0.047, 1, 14), skin, { rough: 0.55 }));

  // torso as a lathe, then squashed front to back, so it reads as a chest and not a pipe
  const torsoGeo = st.geo.lathe([[0.15, 0], [0.155, 0.12], [0.14, 0.4], [0.155, 0.72], [0.185, 0.9], [0.17, 0.97], [0.07, 1]], 28);
  const torsoRoot = new Transform();
  torsoRoot.setParent(root);
  const torso = keep(M(torsoGeo, o.shirt, { rough: 0.85, spec: 0.1 }, torsoRoot));
  const apron = o.apron ? keep(M(st.geo.lathe([[0.158, 0.05], [0.16, 0.4], [0.17, 0.82]], 28), o.apron, { rough: 0.8, spec: 0.12 }, torsoRoot)) : null;
  const pelvis = keep(M(st.geo.sphere(0.155, 18), o.trousers!, { rough: 0.85, spec: 0.1 }, torsoRoot));
  pelvis.scale.set(1.12, 0.62, 0.78);

  const tapered = (rt: number, rb: number, c: V, extra: any = {}) => keep(M(st.geo.cyl(rt, rb, 1, 14), c, { rough: 0.85, spec: 0.1, ...extra }));
  const upperArm = [tapered(0.04, 0.05, o.shirt), tapered(0.04, 0.05, o.shirt)];
  const foreArm = [tapered(0.032, 0.041, o.shirt), tapered(0.032, 0.041, o.shirt)];
  const thigh = [tapered(0.058, 0.082, o.trousers!), tapered(0.058, 0.082, o.trousers!)];
  const shin = [tapered(0.04, 0.059, o.trousers!), tapered(0.04, 0.059, o.trousers!)];
  const joints = Array.from({ length: 8 }, (_, i) => keep(M(st.geo.sphere(i < 2 ? 0.058 : i < 4 ? 0.045 : i < 6 ? 0.06 : 0.047, 12), i < 4 ? o.shirt : o.trousers!, { rough: 0.85, spec: 0.1 })));
  const glove = o.glove ?? skin;
  const handExtra = o.glove ? { rough: 0.32, spec: 0.7 } : { rough: 0.55, spec: 0.25 };
  const hands = [0, 1].map(() => {
    const h = keep(M(st.geo.sphere(0.05, 14), glove, handExtra));
    h.scale.set(0.8, 1.35, 0.42);
    return h;
  });
  const thumbs = [0, 1].map(() => {
    const t = keep(M(st.geo.sphere(0.019, 8), glove, handExtra));
    t.scale.set(0.8, 1.8, 0.8);
    return t;
  });
  const cuffs = o.glove ? [0, 1].map(() => keep(M(st.geo.cyl(0.037, 0.037, 0.07, 12), glove, handExtra))) : [];
  const shoeC: V = [0.08, 0.08, 0.09];
  const shoes = [0, 1].map(() => {
    const sh = keep(M(st.geo.sphere(0.06, 14), shoeC, { rough: 0.45, spec: 0.5 }));
    sh.scale.set(0.9, 0.7, 2.35);
    return sh;
  });

  return {
    root,
    meshes,
    apply(p: Pose) {
      // facing direction from the shoulders
      const rx = p.shR[0] - p.shL[0], rz = p.shR[2] - p.shL[2];
      const heading = Math.atan2(-rz, rx);
      // torso from hip to neck
      const spine = len(sub(p.neck, p.hip));
      torsoRoot.position.set(p.hip[0], p.hip[1] - 0.04, p.hip[2]);
      torsoRoot.rotation.y = heading;
      torso.scale.set(1.12, spine * 1.02, 0.68);
      if (apron) apron.scale.set(1.12, spine * 1.02, 0.7);
      // the lean of the spine
      const sx = p.neck[0] - p.hip[0], sz = p.neck[2] - p.hip[2];
      const fwd = sx * Math.sin(heading) + sz * Math.cos(heading);
      torsoRoot.rotation.x = Math.atan2(fwd, spine);
      pelvis.position.set(0, 0.0, 0);
      headRoot.position.set(...p.head);
      headRoot.rotation.y = heading;
      between(neckM, p.neck, add(p.neck, [0, 0.1, 0]));
      neckM.position.set(p.neck[0], p.neck[1] + 0.03, p.neck[2]);
      neckM.scale.set(1, 0.13, 1);
      // arms
      between(upperArm[0], p.shL, p.elL); between(foreArm[0], p.elL, p.wrL);
      between(upperArm[1], p.shR, p.elR); between(foreArm[1], p.elR, p.wrR);
      // legs
      between(thigh[0], p.hipL, p.knL); between(shin[0], p.knL, p.anL);
      between(thigh[1], p.hipR, p.knR); between(shin[1], p.knR, p.anR);
      const J: V[] = [p.shL, p.shR, p.elL, p.elR, p.hipL, p.hipR, p.knL, p.knR];
      // joints: shoulders, elbows, hips, knees in order of the radius table above
      const order: V[] = [p.shL, p.shR, p.elL, p.elR, p.hipL, p.hipR, p.knL, p.knR];
      order.forEach((v, i) => joints[i].position.set(...v));
      // hands sit beyond the wrist along the forearm
      ([[p.elL, p.wrL], [p.elR, p.wrR]] as [V, V][]).forEach(([e, w], i) => {
        const d = sub(w, e);
        const l = len(d) || 1;
        const dir: V = [d[0] / l, d[1] / l, d[2] / l];
        const c = add(w, mul(dir, 0.05));
        hands[i].position.set(...c);
        aim(hands[i], dir);
        thumbs[i].position.set(c[0] + Math.cos(heading) * (i ? -1 : 1) * 0.03, c[1] - 0.005, c[2] - Math.sin(heading) * (i ? -1 : 1) * 0.03);
        aim(thumbs[i], dir);
        if (cuffs[i]) {
          cuffs[i].position.set(...add(w, mul(dir, -0.012)));
          aim(cuffs[i], dir);
        }
      });
      // shoes: oriented to the facing direction, a little ahead of the ankle
      ([p.anL, p.anR] as V[]).forEach((a, i) => {
        shoes[i].position.set(a[0] + Math.sin(heading) * 0.05, Math.max(0.035, a[1] - 0.01), a[2] + Math.cos(heading) * 0.05);
        shoes[i].rotation.y = heading;
      });
      void J;
    },
    show(v: boolean) {
      root.visible = v;
    },
    color,
  };
}
export { between, add, sub, mul, mix };
