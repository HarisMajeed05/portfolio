// Hygiene AI: a commercial kitchen watched by one ceiling camera, built from what the project documents describe.
// Zones with types, a two stage pipeline, hand and foot events through plane homographies, a contamination index per cell,
// cleaning that resets only the cells it covered, then the P1 plan: an alert lifecycle and a two camera height check.
// The people are scripted. The rules (1 s dwell, allowed contact sources, unobserved intervals, coverage reset) follow the plan.
// Thresholds, confidences and timings on screen are illustrative, not measured.
import { createStage } from "../gl3d";
import { buildPerson, poseFor, BONES, between } from "../figure";
import type { Pose, V } from "../figure";
import type { Factory } from "../mount";
import { hash } from "../c2d";

const CZ = -3.05, CD = 0.9, SY = 0.925; // counter centre z, depth, surface height
const FRONT = CZ + CD / 2;
const STAND = FRONT + 0.3;
const REACH_Z = FRONT - 0.22;
const ZW = 2.3;

const ZONES = [
  { id: "A", name: "prep counter", type: "table / counter", contacts: "hands, objects", x: -3.2, mat: "metal", conf: 0.93, sens: "S2", thr: 0.5, grade: "A" },
  { id: "B", name: "sink edge", type: "sink", contacts: "hands, objects", x: 0, mat: "metal", conf: 0.88, sens: "S1", thr: 0.34, grade: "A" },
  { id: "C", name: "pass counter", type: "table / counter", contacts: "hands, objects", x: 3.2, mat: "plastic", conf: 0.64, sens: "S3", thr: 0.66, grade: "B" },
];
const FLOOR = { x: 0, z: 0.3, w: 7.2, d: 2.8, cols: 12, rows: 5 };
const CC = 6, CR = 2; // cells per counter zone
const NC = CC * CR;
const FLOOR_BASE = ZONES.length * NC;

const LANES: [number, number][] = [[-4.2, -0.54], [4.2, -0.54], [4.2, 0.58], [-4.2, 0.58], [-4.2, 1.42], [4.2, 1.42], [6.4, 1.42]];

type Role = "cook" | "cleaner";
type W = {
  p: ReturnType<typeof buildPerson>; role: Role; x: number; z: number; h: number; ph: number; sp: number;
  goal: number; state: "walk" | "reach" | "clean" | "wait"; t: number; dwell: number; hand: "L" | "R";
  counted: boolean; acted: boolean; act: "place" | "pick" | null; occl: boolean; lean: boolean; outside: boolean; hover: boolean; hx: number; pose: Pose; wait: number; lane: number; on: boolean;
};

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  st.cam.dist = 9.2;
  st.goal.dist = 9.2;
  st.cam.ty = 1.0;
  st.cam.tz = -0.7;
  st.goal.pitch = 0.36;
  st.goal.yaw = 0.3;

  // ---------- the room ----------
  const steel = { metal: 1, rough: 0.3, spec: 0.8, rim: 0.1 };
  const floor = st.lit(st.geo.box(15, 0.1, 8.4), { color: [0.62, 0.67, 0.67], rough: 0.28, spec: 0.7, rim: 0, tiles: 2.4 });
  floor.position.set(0, -0.05, -0.1);
  const wall = st.lit(st.geo.box(15, 3.5, 0.15), { color: [0.8, 0.84, 0.84], rough: 0.45, spec: 0.3, rim: 0.05 });
  wall.position.set(0, 1.75, CZ - 0.62);
  for (let i = 1; i < 8; i++) {
    const g = st.lit(st.geo.box(15, 0.012, 0.01), { color: [0.45, 0.5, 0.5], rough: 0.8, rim: 0, cast: false });
    g.position.set(0, i * 0.3, CZ - 0.535);
  }
  const side = st.lit(st.geo.box(0.15, 3.5, 8.4), { color: [0.7, 0.75, 0.75], opacity: 0.32, rough: 0.5, rim: 0.2 });
  side.position.set(-7.4, 1.75, -0.1);
  const hood = st.lit(st.geo.box(8.6, 0.5, 1.3), { color: [0.7, 0.72, 0.74], ...steel, rough: 0.4 });
  hood.position.set(0, 3.0, CZ - 0.05);
  for (let i = 0; i < 3; i++) {
    const lamp = st.lit(st.geo.box(1.4, 0.03, 0.25), { color: [0.9, 0.95, 1], emis: [0.9, 0.95, 1], rim: 0, cast: false });
    lamp.position.set(-2.8 + i * 2.8, 2.74, CZ + 0.15);
  }
  const shelf = st.lit(st.geo.box(5.4, 0.05, 0.32), { color: [0.7, 0.72, 0.74], ...steel });
  shelf.position.set(-1.2, 1.75, CZ - 0.42);
  for (let i = 0; i < 9; i++) {
    const cont = st.lit(st.geo.box(0.34, 0.2, 0.24), { color: i % 2 ? [0.85, 0.87, 0.88] : [0.3, 0.55, 0.75], rough: 0.4, spec: 0.5, rim: 0.1 });
    cont.position.set(-3.5 + i * 0.6, 1.87, CZ - 0.42);
  }
  // counters
  ZONES.forEach((z) => {
    const body = st.lit(st.geo.box(ZW + 0.08, 0.82, CD - 0.08), { color: [0.78, 0.8, 0.82], ...steel });
    body.position.set(z.x, 0.43, CZ);
    const top = st.lit(st.geo.box(ZW + 0.14, 0.045, CD), { color: [0.82, 0.84, 0.86], ...steel, rough: 0.22 });
    top.position.set(z.x, SY - 0.022, CZ);
    const splash = st.lit(st.geo.box(ZW + 0.14, 0.26, 0.03), { color: [0.82, 0.84, 0.86], ...steel });
    splash.position.set(z.x, SY + 0.13, CZ - CD / 2 + 0.015);
    const kick = st.lit(st.geo.box(ZW, 0.08, CD - 0.14), { color: [0.1, 0.11, 0.12], rough: 0.7, rim: 0 });
    kick.position.set(z.x, 0.04, CZ);
    for (let k = -1; k <= 1; k += 2) {
      const seam = st.lit(st.geo.box(0.012, 0.66, 0.01), { color: [0.2, 0.22, 0.24], rough: 0.7, rim: 0, cast: false });
      seam.position.set(z.x + k * 0.38, 0.47, CZ + CD / 2 - 0.035);
      const handle = st.lit(st.geo.cyl(0.012, 0.012, 0.3, 10), { color: [0.85, 0.87, 0.9], ...steel, rough: 0.2 });
      handle.position.set(z.x + k * 0.38 + 0.06, 0.62, CZ + CD / 2 - 0.0);
    }
  });
  // things on the counters, so each zone looks like what it is
  const board = st.lit(st.geo.box(0.7, 0.025, 0.42), { color: [0.78, 0.62, 0.4], rough: 0.65, spec: 0.2, rim: 0.05 });
  board.position.set(-3.4, SY + 0.012, CZ + 0.08);
  const bowl = st.lit(st.geo.lathe([[0.001, 0], [0.12, 0.002], [0.2, 0.09], [0.21, 0.12], [0.19, 0.12], [0.18, 0.1], [0.11, 0.015], [0.001, 0.012]], 28), { color: [0.85, 0.87, 0.9], ...steel, rough: 0.25 });
  bowl.position.set(-2.55, SY, CZ - 0.12);
  const basin = st.lit(st.geo.box(1.1, 0.03, 0.56), { color: [0.34, 0.36, 0.38], ...steel, rough: 0.35 });
  basin.position.set(0, SY + 0.004, CZ + 0.02);
  const faucetBase = st.lit(st.geo.cyl(0.04, 0.05, 0.1, 14), { color: [0.9, 0.92, 0.95], ...steel, rough: 0.15 });
  faucetBase.position.set(0, SY + 0.05, CZ - 0.3);
  const faucetNeck = st.lit(st.geo.cyl(0.018, 0.018, 0.4, 12), { color: [0.9, 0.92, 0.95], ...steel, rough: 0.15 });
  faucetNeck.position.set(0, SY + 0.3, CZ - 0.3);
  const faucetSpout = st.lit(st.geo.cyl(0.018, 0.018, 0.28, 12), { color: [0.9, 0.92, 0.95], ...steel, rough: 0.15 });
  faucetSpout.rotation.x = Math.PI / 2;
  faucetSpout.position.set(0, SY + 0.5, CZ - 0.16);
  [-0.22, 0.22].forEach((dx) => {
    const knob = st.lit(st.geo.sphere(0.035, 12), { color: [0.9, 0.92, 0.95], ...steel, rough: 0.15 });
    knob.position.set(dx, SY + 0.06, CZ - 0.3);
  });
  const tray = st.lit(st.geo.box(0.9, 0.035, 0.5), { color: [0.2, 0.22, 0.24], rough: 0.55, spec: 0.3, rim: 0.05 });
  tray.position.set(3.0, SY + 0.018, CZ + 0.06);
  [0, 1].forEach((i) => {
    const tub = st.lit(st.geo.box(0.34, 0.16, 0.26), { color: [0.9, 0.9, 0.86], rough: 0.4, spec: 0.4, rim: 0.05 });
    tub.position.set(3.7 + i * 0.01, SY + 0.08 + i * 0.16, CZ - 0.18);
  });
  const fridge = st.lit(st.geo.box(1.25, 2.1, 0.95), { color: [0.78, 0.8, 0.82], ...steel });
  fridge.position.set(5.5, 1.05, CZ);
  [-0.5, -0.43].forEach((dx) => {
    const fh = st.lit(st.geo.cyl(0.015, 0.015, 1.1, 10), { color: [0.85, 0.87, 0.9], ...steel, rough: 0.2 });
    fh.position.set(5.5 + dx - 0.02, 1.15, CZ + 0.5);
  });
  // wet floor sign and mop bucket, shown when the floor is being cleaned
  const signA = st.lit(st.geo.box(0.38, 0.62, 0.015), { color: [0.95, 0.78, 0.1], rough: 0.5, spec: 0.3, rim: 0 });
  const signB = st.lit(st.geo.box(0.38, 0.62, 0.015), { color: [0.95, 0.78, 0.1], rough: 0.5, spec: 0.3, rim: 0 });
  signA.position.set(-5.0, 0.3, 1.0); signA.rotation.set(-0.22, 0.4, 0);
  signB.position.set(-5.0, 0.3, 1.0); signB.rotation.set(0.22, 0.4, 0);
  const bucket = st.lit(st.geo.lathe([[0.001, 0], [0.17, 0.0], [0.22, 0.3], [0.2, 0.3], [0.16, 0.02], [0.001, 0.02]], 22), { color: [0.95, 0.78, 0.1], rough: 0.4, spec: 0.5, rim: 0.05 });
  bucket.position.set(5.0, 0, 1.6);

  // the ceiling camera: a dome on a short pole, above the floor zone
  const CAM: V = [0, 3.3, 1.5];
  const dome = st.lit(st.geo.sphere(0.17, 22), { color: [0.04, 0.05, 0.06], rough: 0.08, spec: 1, rim: 0.2, cast: false });
  dome.position.set(CAM[0], CAM[1] - 0.02, CAM[2]);
  dome.scale.set(1, 0.7, 1);
  const camBase = st.lit(st.geo.cyl(0.19, 0.19, 0.08, 24), { color: [0.9, 0.92, 0.93], rough: 0.4, spec: 0.5, rim: 0.1, cast: false });
  camBase.position.set(CAM[0], CAM[1] + 0.06, CAM[2]);
  const camPole = st.lit(st.geo.cyl(0.02, 0.02, 1.0, 10), { color: [0.5, 0.52, 0.54], rough: 0.5, rim: 0, cast: false });
  camPole.position.set(CAM[0], CAM[1] + 0.6, CAM[2]);
  // the second view used in the fusion stage, on the right wall at hip height
  const CAM2: V = [5.4, 1.5, 0.2];
  const cam2 = st.lit(st.geo.box(0.22, 0.16, 0.3), { color: [0.9, 0.92, 0.93], rough: 0.4, spec: 0.5, rim: 0.1, cast: false });
  cam2.position.set(...CAM2);
  cam2.rotation.y = 1.0;

  // ---------- overlays ----------
  const lines = st.lines(900, { color: ctx.col.sig, opacity: 0.95, vertexColor: true });
  const dim = st.lines(200, { color: [0.7, 0.78, 0.76], opacity: 0.2 });
  const rects: [number, number, number, number, number][] = [];
  ZONES.forEach((z) => {
    for (let r = 0; r < CR; r++)
      for (let c = 0; c < CC; c++) rects.push([z.x - ZW / 2 + ((c + 0.5) * ZW) / CC, SY + 0.004, CZ - (CD - 0.1) / 2 + ((r + 0.5) * (CD - 0.1)) / CR, ZW / CC - 0.02, (CD - 0.1) / CR - 0.02]);
  });
  for (let r = 0; r < FLOOR.rows; r++)
    for (let c = 0; c < FLOOR.cols; c++) rects.push([FLOOR.x - FLOOR.w / 2 + ((c + 0.5) * FLOOR.w) / FLOOR.cols, 0.012, FLOOR.z - FLOOR.d / 2 + ((r + 0.5) * FLOOR.d) / FLOOR.rows, FLOOR.w / FLOOR.cols - 0.03, FLOOR.d / FLOOR.rows - 0.03]);
  const grid = st.cells(rects);
  const cont = new Float32Array(rects.length); // contamination 0..1 per cell
  const cover = new Float32Array(rects.length); // flash of the cells a cleaning pass just covered
  const covered = new Uint8Array(FLOOR.cols * FLOOR.rows);
  // every surface starts clean, so the heat you see is only what happens on camera

  // ---------- people ----------
  const cook = (skin: V, shirt: V) => buildPerson(st, skin, shirt, { apron: [0.9, 0.93, 0.97], glove: [0.16, 0.42, 0.82], cap: [0.88, 0.92, 0.96], trousers: [0.2, 0.22, 0.27] });
  const mk = (p: W["p"], role: Role, x: number, z: number, goal: number): W => ({ p, role, x, z, h: 0, ph: 0, sp: 1, goal, state: "walk", t: 0, dwell: 1, hand: "R", counted: false, acted: false, act: null, occl: false, lean: false, outside: false, hover: false, hx: 0, pose: poseFor(x, z, 0, 0, 0), wait: 0, lane: 0, on: role === "cook" });
  const workers: W[] = [
    mk(cook([0.78, 0.6, 0.48], [0.95, 0.95, 0.94]), "cook", -5.2, 0.9, 0),
    mk(cook([0.52, 0.36, 0.27], [0.94, 0.95, 0.95]), "cook", 5.2, 1.2, 2),
    mk(buildPerson(st, [0.7, 0.52, 0.4], [0.17, 0.3, 0.5], { glove: [0.92, 0.76, 0.1], trousers: [0.15, 0.25, 0.42], hair: [0.1, 0.07, 0.05] }), "cleaner", -6.8, -0.54, 0),
  ];
  const mopHead = st.lit(st.geo.box(0.85, 0.035, 0.24), { color: [0.9, 0.86, 0.62], rough: 0.95, spec: 0.05, rim: 0 });
  const mopHandle = st.lit(st.geo.cyl(0.013, 0.013, 1, 8), { color: [0.55, 0.57, 0.6], ...steel, rough: 0.4 });

  // a yellow cleaning cloth in the cook's hand whenever a wipe is running
  const cloths = [0, 1].map(() => {
    const m = st.lit(st.geo.box(0.22, 0.03, 0.17), { color: [0.95, 0.88, 0.3], rough: 0.95, spec: 0.04, rim: 0 });
    m.visible = false;
    return m;
  });

  // objects people put down: one item per counter, placed by a cook and picked up later
  type Item = { m: ReturnType<typeof st.lit>; on: boolean; x: number; age: number; life: number; drop: number };
  const items: Item[] = ZONES.map((z, i) => {
    const m = st.lit(st.geo.box(0.46, 0.14, 0.32), { color: i === 1 ? [0.28, 0.5, 0.75] : [0.92, 0.9, 0.84], rough: 0.4, spec: 0.4, rim: 0.05 });
    m.visible = false;
    return { m, on: false, x: z.x, age: 0, life: 0, drop: 0 };
  });
  // heat ramp shared by the cells and the outline of an object: blue for a short stay, red for a long one
  const RAMP: V[] = [[0.15, 0.45, 1], [0.1, 0.8, 0.75], [0.98, 0.8, 0.2], [0.95, 0.2, 0.15]];
  const heatCol = (v: number): V => {
    const x = Math.max(0, Math.min(1, v)) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(x));
    const a = RAMP[i], b = RAMP[i + 1], f = x - i;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };

  // ---------- state ----------
  const alerts = ZONES.map(() => ({ s: 0, t: 0, esc: 0 })); // 0 none, 1 open, 2 assigned, 3 acknowledged, 4 verified, 5 closed
  const ALERT = ["no alert", "open", "assigned", "acknowledged", "verified", "closed"];
  const touches = [0, 0, 0];
  let stage = 0, t0 = 0, time = 0;
  let hovers = 0, rejected = 0, events = 0;
  let frames = 0, poseFrames = 0, acc = 0;
  let mopped = 0, cleaned = 0, cleanerAway = 3, clothSeen = 0;
  const sig = ctx.col.sig, warn = ctx.col.warn;
  const mixc = (a: number[], b: number[], t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const zoneIndex = (zi: number) => {
    let sum = 0;
    for (let i = 0; i < NC; i++) sum += cont[zi * NC + i];
    return Math.min(1, (sum / NC) * 2.4);
  };
  const cellAt = (zi: number, hx: number) => Math.max(0, Math.min(CC - 1, Math.floor(((hx - (ZONES[zi].x - ZW / 2)) / ZW) * CC)));
  let fusion = false;

  ctx.action("hover", "Hover over a zone", () => {
    const w = workers[0];
    w.goal = 1;
    w.state = "walk";
    w.hover = true;
    ctx.log("hand held just above the sink edge");
  });

  function floorStep(a: V, dt: number) {
    if (a[1] > 0.1) return;
    const cx = Math.floor(((a[0] - (FLOOR.x - FLOOR.w / 2)) / FLOOR.w) * FLOOR.cols);
    const cz = Math.floor(((a[2] - (FLOOR.z - FLOOR.d / 2)) / FLOOR.d) * FLOOR.rows);
    if (cx < 0 || cx >= FLOOR.cols || cz < 0 || cz >= FLOOR.rows) return;
    const i = FLOOR_BASE + cz * FLOOR.cols + cx;
    cont[i] = Math.min(1, cont[i] + dt * 0.1);
  }
  function cleanerInFloor(w: W) {
    return Math.abs(w.x) < FLOOR.w / 2 + 0.2 && w.z > FLOOR.z - FLOOR.d / 2 - 0.3 && w.z < FLOOR.z + FLOOR.d / 2 + 0.3;
  }
  function updateCleaner(w: W, dt: number, t: number) {
    if (stage < 3) {
      w.p.show(false);
      w.on = false;
      w.x = -6.8;
      w.lane = 0;
      return;
    }
    if (!w.on) {
      cleanerAway -= dt;
      if (cleanerAway > 0) return;
      w.on = true;
      w.x = -6.8;
      w.z = LANES[0][1];
      w.lane = 0;
      covered.fill(0);
      ctx.log("person in a floor zone, moving in slow lanes: tool check starts");
    }
    const target = LANES[Math.min(LANES.length - 1, w.lane)];
    const dx = target[0] - w.x, dz = target[1] - w.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.1) {
      w.lane++;
      if (w.lane >= LANES.length) {
        w.on = false;
        cleanerAway = 9;
        w.p.show(false);
        let cov = 0;
        for (let i = 0; i < covered.length; i++) cov += covered[i];
        mopped++;
        ctx.log(`mop pass done, floor zone ${Math.round((cov / covered.length) * 100)}% covered`);
        return;
      }
    } else {
      w.x += (dx / d) * dt * 1.15;
      w.z += (dz / d) * dt * 1.15;
      const ang = Math.atan2(dx, dz);
      let dh = ang - w.h;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      w.h += dh * Math.min(1, dt * 5);
      w.ph += dt * 5.2;
      w.sp = 0.7;
    }
    // the mop head sweeps side to side ahead of the cleaner
    const fw: V = [Math.sin(w.h), 0, Math.cos(w.h)];
    const rt: V = [Math.cos(w.h), 0, -Math.sin(w.h)];
    const lat = Math.sin(t * 3.1) * 0.4;
    const head: V = [w.x + fw[0] * 0.72 + rt[0] * lat, 0.02, w.z + fw[2] * 0.72 + rt[2] * lat];
    const hd: V = [-fw[0] * 0.55 - rt[0] * lat * 0.2, 0.84, -fw[2] * 0.55 - rt[2] * lat * 0.2];
    const hl = Math.hypot(hd[0], hd[1], hd[2]);
    const hu: V = [hd[0] / hl, hd[1] / hl, hd[2] / hl];
    const pose = poseFor(w.x, w.z, w.h, w.ph, w.sp, [
      { hand: "R", target: [head[0] + hu[0] * 1.15, head[1] + hu[1] * 1.15, head[2] + hu[2] * 1.15], k: 1 },
      { hand: "L", target: [head[0] + hu[0] * 0.8, head[1] + hu[1] * 0.8, head[2] + hu[2] * 0.8], k: 1 },
    ]);
    w.pose = pose;
    w.p.apply(pose);
    for (const a of [pose.anL, pose.anR]) floorStep(a, dt);
    mopHead.position.set(head[0], 0.02, head[2]);
    mopHead.rotation.y = w.h;
    between(mopHandle, head, [pose.wrR[0] + hu[0] * 0.12, pose.wrR[1] + hu[1] * 0.12, pose.wrR[2] + hu[2] * 0.12]);
    // the mop covers the floor cells under it and resets their contamination
    for (let r = 0; r < FLOOR.rows; r++)
      for (let c = 0; c < FLOOR.cols; c++) {
        const cx = FLOOR.x - FLOOR.w / 2 + ((c + 0.5) * FLOOR.w) / FLOOR.cols;
        const cz = FLOOR.z - FLOOR.d / 2 + ((r + 0.5) * FLOOR.d) / FLOOR.rows;
        if (Math.abs(cx - head[0]) < 0.45 && Math.abs(cz - head[2]) < 0.32) {
          const i = FLOOR_BASE + r * FLOOR.cols + c;
          cont[i] = 0;
          cover[i] = 1;
          covered[r * FLOOR.cols + c] = 1;
        }
      }
  }

  return {
    dwell: 12,
    resize: () => st.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      fusion = i === 5;
      ctx.log(
        [
          "zones drawn on the camera view, type picked from a dropdown",
          "person detector on the downscaled frame, pose on zone crops",
          "wrists through the surface plane, ankles through the floor plane",
          "events raise the index, cleaning resets only the covered cells",
          "P1 plan: one alert per zone, routed, verified by cleaning",
          "P1 plan, best effort: a second view measures fingertip height",
        ][i]
      );
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      lines.clear();
      dim.clear();
      acc += dt;
      while (acc > 1 / 30) {
        acc -= 1 / 30;
        frames++;
      }

      // ---- cooks and the cleaner ----
      let near = 0;
      workers.forEach((w, wi) => {
        if (w.role === "cleaner") {
          updateCleaner(w, dt, t);
          return;
        }
        const z = ZONES[w.goal];
        const tx = z.x + (wi ? 0.5 : -0.5), tz = STAND;
        if (w.state === "walk") {
          const dx = tx - w.x, dz = tz - w.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.07) {
            const ang = Math.atan2(dx, dz);
            let dh = ang - w.h;
            dh = Math.atan2(Math.sin(dh), Math.cos(dh));
            w.h += dh * Math.min(1, dt * 5);
            w.x += (dx / d) * dt * 1.15;
            w.z += (dz / d) * dt * 1.15;
            w.ph += dt * 6.6;
            w.sp = Math.min(1, w.sp + dt * 4);
          } else {
            // arrived: wipe if a cleaning is wanted here, otherwise touch for a random time
            const idx = zoneIndex(w.goal);
            const wantClean = stage >= 3 && (alerts[w.goal].s >= 2 || idx > z.thr * 0.85) && hash(t * 3 + wi) < 0.85;
            w.state = wantClean ? "clean" : "reach";
            w.t = 0;
            w.dwell = hash(t * 7 + wi * 3) < 0.65 ? 1.05 + hash(t * 5 + wi) * 1.1 : 0.35 + hash(t * 9) * 0.5;
            w.hand = hash(t + wi) < 0.5 ? "L" : "R";
            w.counted = false;
            w.occl = hash(t * 11 + wi) < 0.22;
            w.hover = w.hover || hash(t * 13 + wi) < (fusion ? 0.5 : 0.25);
            w.hx = z.x + (hash(w.goal * 7 + Math.floor(t)) - 0.5) * 1.5;
            // now and then the body touches the counter without a hand, or the hand stays outside the marked zone
            w.lean = !wantClean && hash(t * 17 + wi) < 0.2;
            w.outside = !wantClean && !w.lean && hash(t * 19 + wi) < 0.18;
            if (w.outside) w.hx = z.x + (hash(t * 23 + wi) < 0.5 ? -1 : 1) * (ZW / 2 + 0.6);
            if (w.lean || w.outside) w.dwell = Math.max(w.dwell, 1.3);
            // put an object down on a free counter, or take the one that is there
            w.act = null;
            w.acted = false;
            const it = items[w.goal];
            if (!wantClean && !w.lean && !w.outside) {
              if (!it.on && hash(t * 29 + wi) < 0.55) {
                w.act = "place";
                w.hx = z.x + (hash(t * 31 + wi) - 0.5) * 1.1;
                w.dwell = Math.max(w.dwell, 1.2);
              } else if (it.on && it.age > 4 && hash(t * 37 + wi) < 0.6) {
                w.act = "pick";
                w.hx = it.x;
                w.dwell = Math.max(w.dwell, 1.2);
              }
            }
          }
        } else {
          w.sp = Math.max(0, w.sp - dt * 5);
          if (w.lean) w.z += (STAND - 0.24 - w.z) * Math.min(1, dt * 3); // the body leans into the zone with the arms down
          const dh = Math.atan2(Math.sin(Math.PI - w.h), Math.cos(Math.PI - w.h));
          w.h += dh * Math.min(1, dt * 5);
          w.t += dt;
          // heat builds for as long as a hand stays on the surface, so a long touch ends up red and a brush stays blue
          if (w.state === "reach" && w.t > 0.5 && w.t < w.dwell + 0.6 && !w.lean && !w.outside && !w.occl && !(w.hover && fusion)) {
            const c0 = cellAt(w.goal, w.hx);
            for (let k = -1; k <= 1; k++) {
              const c = Math.max(0, Math.min(CC - 1, c0 + k));
              for (let r = 0; r < CR; r++) {
                const i = w.goal * NC + r * CC + c;
                cont[i] = Math.min(1, cont[i] + dt * (k === 0 ? 0.2 : 0.09) * (w.goal === 1 ? 1.35 : 1));
              }
            }
          }
          // the object leaves or arrives when the hand lets go
          if (w.act && !w.acted && w.t > 0.9) {
            w.acted = true;
            const it = items[w.goal];
            if (w.act === "place") {
              it.on = true;
              it.x = Math.max(z.x - 0.8, Math.min(z.x + 0.8, w.hx));
              it.age = 0;
              it.life = 9 + hash(t * 41 + wi) * 8;
              it.drop = 0.25;
              if (stage >= 2) ctx.log(`object placed on ${z.id}: its cells start to heat`);
            } else {
              it.on = false;
              if (stage >= 2) ctx.log(`object taken from ${z.id} after ${it.age.toFixed(0)} s`);
            }
          }
          const dur = w.state === "clean" ? 2.4 : w.dwell + 0.9;
          if (w.state === "reach" && !w.counted && w.t > 0.5 + 1.0 && w.dwell >= 1.0) {
            w.counted = true;
            if (w.lean) {
              if (stage >= 2) ctx.log(`torso over ${z.id} for ${w.dwell.toFixed(1)} s: not a hand or foot, no event`);
            } else if (w.outside) {
              if (stage >= 2) ctx.log(`wrist outside the marked zone ${z.id}: no event`);
            } else if (w.occl) {
              if (stage >= 2) ctx.log(`wrist occluded on ${z.id}, interval unobserved`);
            } else if (w.hover && fusion) {
              rejected++;
              if (stage >= 2) ctx.log(`fusion: fingertip 0.12 m above ${z.id}, not a touch`);
            } else {
              if (w.hover) hovers++;
              events++;
              touches[w.goal]++;
              const wgt = Math.min(1, w.dwell / 2.2) * (w.goal === 1 ? 1.35 : 1);
              const c0 = cellAt(w.goal, w.hx);
              for (let k = -1; k <= 1; k++) {
                const c = Math.max(0, Math.min(CC - 1, c0 + k));
                for (let r = 0; r < CR; r++) cont[w.goal * NC + r * CC + c] = Math.min(1, cont[w.goal * NC + r * CC + c] + 0.0 * wgt * (k === 0 ? 1 : 0.5));
              }
              if (stage >= 2) ctx.log(`hand event ${z.id}: dwell ${w.dwell.toFixed(1)} s${w.hover ? ", hover counted (single view)" : ""}`, true);
            }
          } else if (w.state === "reach" && !w.counted && w.t > 0.5 + w.dwell && w.dwell < 1.0) {
            w.counted = true;
            if (stage >= 2) ctx.log(`brush over ${z.id}, ${w.dwell.toFixed(1)} s under 1 s, no event`);
          }
          if (w.state === "clean") {
            const hx = z.x + Math.sin(w.t * 4.2) * 0.95;
            w.hx = hx;
            if (w.t > 0.35) {
              for (let c = 0; c < CC; c++) {
                const cx = z.x - ZW / 2 + ((c + 0.5) * ZW) / CC;
                if (Math.abs(cx - hx) < 0.3)
                  for (let r = 0; r < CR; r++) {
                    cont[w.goal * NC + r * CC + c] = 0;
                    cover[w.goal * NC + r * CC + c] = 1;
                  }
              }
            }
            if (w.t > 2.0 && !w.counted) {
              w.counted = true;
              cleaned++;
              clothSeen++;
              if (stage >= 3) ctx.log(`wipe on ${z.id} detected, covered cells reset`);
              const a = alerts[w.goal];
              if (a.s >= 1 && a.s <= 3) {
                a.s = 4;
                a.t = t;
                if (stage >= 4) ctx.log(`alert ${z.id} verified by cleaning in the zone`);
              }
            }
          }
          if (w.t > dur) {
            w.state = "walk";
            w.hover = false;
            // after a cleaning or a touch, go where the index is highest half of the time
            let best = (w.goal + 1 + Math.floor(hash(t * 5 + wi) * 2)) % 3;
            if (stage >= 3 && hash(t * 2.3 + wi) < 0.5) {
              let m = -1;
              for (let k = 0; k < 3; k++)
                if (zoneIndex(k) > m) {
                  m = zoneIndex(k);
                  best = k;
                }
            }
            w.goal = best;
          }
        }
        const hy = SY + 0.065 + (w.hover && w.state === "reach" ? 0.17 : 0) + (w.state === "reach" ? Math.sin(w.t * 3) * 0.004 : 0);
        const target: V = [w.hx + (w.hand === "L" ? -0.1 : 0.1), hy, REACH_Z];
        const rel = w.state === "reach" && w.t > w.dwell + 0.6 ? Math.max(0, 1 - (w.t - w.dwell - 0.6) * 4) : 1;
        const k = w.state === "walk" || w.lean ? 0 : Math.min(1, w.t * 2.6) * rel;
        const pose = poseFor(w.x, w.z, w.h, w.ph, w.sp, { hand: w.hand, target, k });
        w.pose = pose;
        w.p.apply(pose);
        for (const a of [pose.anL, pose.anR]) floorStep(a, dt);
        const cm = cloths[wi];
        const wiping = w.state === "clean" && w.t > 0.35 && w.t < 2.3;
        cm.visible = wiping;
        if (wiping) {
          cm.position.set(target[0], SY + 0.03, REACH_Z);
          cm.rotation.y = Math.sin(w.t * 4.2) * 0.4;
        }
        if (Math.abs(w.z - STAND) < 0.45) near++;
      });
      const cw = workers[2];
      const cleanerOn = cw.on && stage >= 3;
      cw.p.show(cleanerOn);
      mopHead.visible = mopHandle.visible = signA.visible = signB.visible = cleanerOn;

      // pose gate: the detector runs every frame, pose only when someone is at a zone
      if (near > 0) poseFrames += dt * 6.5;

      // ---- alerts (P1 plan) ----
      ZONES.forEach((z, zi) => {
        const a = alerts[zi];
        const idx = zoneIndex(zi);
        if (stage >= 4) {
          if (a.s === 0 && idx >= z.thr) {
            a.s = 1;
            a.t = t;
            a.esc = 0;
            ctx.log(`alert ${z.id} opened: index ${Math.round(idx * 100)} over ${z.sens} threshold`, true);
          } else if (a.s === 1 && t - a.t > 1.4) {
            a.s = 2;
            a.t = t;
            ctx.log(`alert ${z.id} assigned to the day shift cleaning group`);
          } else if (a.s === 2 && t - a.t > 2.2) {
            a.s = 3;
            a.t = t;
            ctx.log(`alert ${z.id} acknowledged by signed one-time link`);
          } else if (a.s === 3 && t - a.t > 9 && a.esc === 0) {
            a.esc = 1;
            ctx.log(`alert ${z.id} escalated to the supervisor`, true);
          } else if (a.s === 4 && t - a.t > 1.8) {
            a.s = 5;
            a.t = t;
          } else if (a.s === 5 && t - a.t > 2.5) a.s = 0;
        } else if (a.s) a.s = 0;
      });

      for (let i = 0; i < cont.length; i++) cont[i] *= 1 - dt * 0.006;
      // an object heats the cells under and around it for as long as it stays: blue first, red when it has been there a while
      items.forEach((it, zi) => {
        if (it.on) {
          it.age += dt;
          it.drop = Math.max(0, it.drop - dt * 0.8);
          if (it.age > it.life) {
            it.on = false;
            if (stage >= 2) ctx.log(`object on ${ZONES[zi].id} picked up after ${it.age.toFixed(0)} s`);
          }
          for (let c = 0; c < CC; c++) {
            const cx = ZONES[zi].x - ZW / 2 + ((c + 0.5) * ZW) / CC;
            if (Math.abs(cx - it.x) < 0.42) for (let r = 0; r < CR; r++) cont[zi * NC + r * CC + c] = Math.min(1, cont[zi * NC + r * CC + c] + dt * 0.1);
          }
        }
        it.m.visible = it.on;
        it.m.position.set(it.x, SY + 0.07 + it.drop, CZ + 0.05);
        if (it.on && stage >= 2) {
          const hc = heatCol(Math.min(1, it.age / 12));
          lines.box(it.x, SY + 0.08, CZ + 0.05, 0.56, 0.2, 0.42, hc);
          const pj = st.project(it.x, SY + 0.3, CZ + 0.05);
          if (pj.ok) ctx.label(`obj${zi}`, pj.x - 24, pj.y - 6, `object ${it.age.toFixed(0)} s`, it.age > 8 ? "lbl--warn" : "lbl--note");
        }
      });

      // ---- cell colours ----
      for (let i = 0; i < rects.length; i++) {
        cover[i] = Math.max(0, cover[i] - dt * 0.7);
        const v = cont[i];
        // heatmap ramp: cool blue-green for clean, amber, then the warning colour for contaminated
        const hv = Math.min(1, v * 1.1);
        let col: V = heatCol(hv);
        let al = 0;
        if (stage >= 2) al = v < 0.015 ? 0.04 : 0.28 + hv * 0.5;
        if (stage >= 3 && cover[i] > 0) {
          col = mixc(col, [0.55, 0.85, 1], cover[i]);
          al = Math.max(al, 0.15 + cover[i] * 0.6);
        }
        grid.set(i, col, al);
      }
      grid.push();

      // ---- zone outlines and the drawing animation ----
      const zonePoly = (zi: number): number[][] => {
        const z = ZONES[zi];
        return [[z.x - ZW / 2, SY + 0.01, CZ - CD / 2 + 0.05], [z.x + ZW / 2, SY + 0.01, CZ - CD / 2 + 0.05], [z.x + ZW / 2, SY + 0.01, CZ + CD / 2 - 0.05], [z.x - ZW / 2, SY + 0.01, CZ + CD / 2 - 0.05]];
      };
      const floorPoly = [[FLOOR.x - FLOOR.w / 2, 0.015, FLOOR.z - FLOOR.d / 2], [FLOOR.x + FLOOR.w / 2, 0.015, FLOOR.z - FLOOR.d / 2], [FLOOR.x + FLOOR.w / 2, 0.015, FLOOR.z + FLOOR.d / 2], [FLOOR.x - FLOOR.w / 2, 0.015, FLOOR.z + FLOOR.d / 2]];
      const drawPoly = (pts: number[][], prog: number, c: V) => {
        const n = pts.length;
        const shown = prog * n;
        for (let k = 0; k < n; k++) {
          const f = Math.max(0, Math.min(1, shown - k));
          if (f <= 0) break;
          const a = pts[k], b = pts[(k + 1) % n];
          lines.seg(a[0], a[1], a[2], a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, c);
        }
      };
      const zoneCol: V = stage === 5 ? [sig[0] * 0.6, sig[1] * 0.6, sig[2] * 0.6] : [sig[0], sig[1], sig[2]];
      const polyProg = (i: number) => (stage === 0 ? Math.max(0, Math.min(1, (lt - i * 1.4) / 1.2)) : 1);
      ZONES.forEach((z, zi) => {
        const unconfirmed = z.conf < 0.7 && stage <= 1;
        drawPoly(zonePoly(zi), polyProg(zi), unconfirmed ? [warn[0], warn[1], warn[2]] : zoneCol);
      });
      drawPoly(floorPoly, polyProg(3), zoneCol);

      // ---- per person overlays ----
      workers.forEach((w, wi) => {
        if (w.role === "cleaner" && !cleanerOn) return;
        const pose = w.pose;
        const nearZone = w.role === "cook" ? Math.abs(w.z - STAND) < 0.45 : cleanerInFloor(w);
        if (stage >= 1) {
          const col: V = stage >= 2 && nearZone ? [sig[0], sig[1], sig[2]] : [0.85, 0.9, 0.88];
          lines.box(w.x, 0.9, w.z, 0.85, 1.85, 0.7, col);
          const pr = st.project(w.x, 1.9, w.z);
          if (pr.ok && stage === 1) ctx.label(`p${wi}`, pr.x - 30, pr.y - 22, `person ${(0.9 + hash(wi + 4) * 0.08).toFixed(2)}`, "lbl--sig");
        }
        if (stage === 1) {
          if (nearZone && w.role === "cook") {
            // the pose crop is cut from the full resolution frame around the zone
            const zx = ZONES[w.goal].x;
            lines.box(zx, SY + 0.7, CZ + 0.5, ZW + 0.5, 1.9, 1.6, sig);
            const pj = st.project(zx, SY + 1.6, CZ + 0.4);
            if (pj.ok) ctx.label(`cr${wi}`, pj.x - 44, pj.y - 10, "pose crop, 5-8 fps", "lbl--sig");
          } else if (w.role === "cook") {
            const pj = st.project(w.x, 1.2, w.z);
            if (pj.ok) ctx.label(`cr${wi}`, pj.x + 30, pj.y, "no zone nearby, pose off", "lbl--dim");
          }
        }
        if (stage === 2 || stage === 5) {
          const keep = new Set(["wrL", "wrR", "anL", "anR"]);
          for (const [a, b] of BONES) {
            const ignored = !(keep.has(a as string) || keep.has(b as string));
            const c: V = ignored ? [0.5, 0.56, 0.55] : [sig[0], sig[1], sig[2]];
            if (!nearZone && w.role === "cook" && stage === 2) continue;
            lines.seg(pose[a][0], pose[a][1], pose[a][2], pose[b][0], pose[b][1], pose[b][2], c);
          }
        }
      });

      // hand and foot events: wrist and ankle go through their planes
      if (stage === 2 || stage === 5) {
        workers.forEach((w, wi) => {
          if (w.role !== "cook") return;
          const hw = w.pose[w.hand === "L" ? "wrL" : "wrR"];
          const onCounter = w.state === "reach" && Math.abs(w.z - STAND) < 0.45;
          if (onCounter) {
            const z = ZONES[w.goal];
            const mc: V = w.hover && fusion ? [warn[0], warn[1], warn[2]] : [sig[0], sig[1], sig[2]];
            lines.seg(hw[0], hw[1], hw[2], hw[0], SY + 0.012, hw[2], mc);
            const mk = 0.09;
            lines.seg(hw[0] - mk, SY + 0.012, hw[2], hw[0] + mk, SY + 0.012, hw[2], mc);
            lines.seg(hw[0], SY + 0.012, hw[2] - mk, hw[0], SY + 0.012, hw[2] + mk, mc);
            const pj = st.project(hw[0], hw[1], hw[2]);
            if (pj.ok) {
              const dw = Math.max(0, Math.min(w.dwell, w.t - 0.5));
              let text = `wrist ${w.hand}  ${dw.toFixed(1)} / 1.0 s`;
              let cls = "lbl--sig";
              if (w.lean) {
                text = "torso over zone: not counted";
                cls = "lbl--dim";
              } else if (w.outside) {
                text = "wrist outside the zone: not counted";
                cls = "lbl--dim";
              } else if (w.occl) {
                text = "wrist occluded, unobserved";
                cls = "lbl--dim";
              } else if (stage === 5) {
                const h = (hw[1] - (SY + 0.04)) * 0.9;
                text = w.hover ? `height ${h.toFixed(2)} m  hover, rejected` : "height 0.02 m  contact";
                cls = w.hover ? "lbl--warn" : "lbl--sig";
              } else if (w.hover && w.t > 1.2) {
                text = "hover, single view counts it";
                cls = "lbl--warn";
              }
              ctx.label(`wr${wi}`, pj.x + 14, pj.y - 6, text, cls);
              ctx.label(`zt${wi}`, pj.x + 14, pj.y + 16, `${z.id}: ${z.type}`, "lbl--dim");
            }
          }
          if (stage === 2) {
            for (const an of [w.pose.anL, w.pose.anR]) {
              if (an[1] < 0.12) {
                const mk = 0.07;
                lines.seg(an[0] - mk, 0.02, an[2], an[0] + mk, 0.02, an[2], sig);
                lines.seg(an[0], 0.02, an[2] - mk, an[0], 0.02, an[2] + mk, sig);
              }
            }
            if (Math.abs(w.z - STAND) < 0.45) {
              const pj = st.project(w.x, 0.5, w.z);
              if (pj.ok) ctx.label(`ig${wi}`, pj.x + 26, pj.y + 8, "torso, hips, knees: ignored", "lbl--dim");
            }
          }
        });
      }

      // cleaning tools: a detector looks for cloths on the counters and mops on the floor, which marks a wipe or a mop pass
      if (stage >= 3) {
        workers.forEach((w, wi) => {
          if (w.role !== "cook" || !cloths[wi].visible) return;
          const cp = cloths[wi].position;
          lines.box(cp.x, SY + 0.06, cp.z, 0.36, 0.14, 0.28, [0.55, 0.85, 1]);
          const pj = st.project(cp.x, SY + 0.22, cp.z);
          if (pj.ok) ctx.label(`cth${wi}`, pj.x + 8, pj.y - 26, `cloth ${(0.84 + hash(wi + 8) * 0.1).toFixed(2)}, wiping`, "lbl--note");
        });
        if (stage === 3) ctx.label("hm", 18, 56, "heatmap: blue = short contact, red = stayed long", "lbl--dim");
      }
      if (stage === 2) ctx.label("hm", 18, 56, "heat starts under every hand and object, longer stay = hotter", "lbl--dim");
      // fusion: the second camera and its view
      if (stage === 5) {
        for (const [x, z] of [[-1.5, CZ - 0.5], [-1.5, CZ + 1.2]]) dim.seg(CAM2[0], CAM2[1], CAM2[2], x, SY, z);
        dim.seg(CAM2[0], CAM2[1], CAM2[2], 0.5, SY + 0.8, CZ - 0.4);
        const pj = st.project(CAM2[0], CAM2[1] + 0.25, CAM2[2]);
        if (pj.ok) ctx.label("c2", pj.x - 30, pj.y - 14, "second view 45-90 deg", "lbl--sig");
      }
      // main camera frustum
      for (const [x, z] of [[-4.6, CZ - 0.5], [4.6, CZ - 0.5], [4.6, 2.0], [-4.6, 2.0]]) dim.seg(CAM[0], CAM[1], CAM[2], x, 0.02, z);
      dim.poly([[-4.6, 0.02, CZ - 0.5], [4.6, 0.02, CZ - 0.5], [4.6, 0.02, 2.0], [-4.6, 0.02, 2.0]], true);

      // ---- zone labels ----
      ZONES.forEach((z, zi) => {
        const a = alerts[zi];
        const idx = zoneIndex(zi);
        const pj = st.project(z.x - ZW / 2, SY + 0.35, CZ + CD / 2);
        if (!pj.ok) return;
        if (stage === 0) {
          const k = (lt - zi * 1.4) / 1.2;
          if (k > 0.9) {
            ctx.label(`z${zi}`, pj.x, pj.y - 4, `zone ${z.id}  ${z.name}`, "lbl--sig");
            if (lt - zi * 1.4 > 1.6) ctx.label(`zd${zi}`, pj.x, pj.y + 18, `type  ${z.type}  v`, "");
            if (lt - zi * 1.4 > 2.4) ctx.label(`zc${zi}`, pj.x, pj.y + 40, `contacts: ${z.contacts}`, "lbl--dim");
            if (lt - zi * 1.4 > 3.0) ctx.label(`zm${zi}`, pj.x, pj.y + 62, z.conf < 0.7 ? `${z.mat} ${z.conf.toFixed(2)}, unconfirmed` : `${z.mat} ${z.conf.toFixed(2)}  eligibility ${z.grade}`, z.conf < 0.7 ? "lbl--warn" : "lbl--note");
          }
        } else if (stage <= 2) {
          ctx.label(`z${zi}`, pj.x, pj.y, `${z.id}  ${z.name}`, "lbl--dim");
        } else if (stage === 3) {
          ctx.label(`z${zi}`, pj.x, pj.y, `${z.id}  index ${Math.round(idx * 100)}`, idx > z.thr ? "lbl--warn" : "lbl--sig");
        } else if (stage === 4) {
          const txt = a.s ? `${z.id}  ${z.sens}  ${ALERT[a.s]}${a.esc && a.s === 3 ? ", escalated" : ""}` : `${z.id}  ${z.sens}  index ${Math.round(idx * 100)} / ${Math.round(z.thr * 100)}`;
          ctx.label(`z${zi}`, pj.x, pj.y, txt, a.s === 1 || a.esc ? "lbl--warn" : a.s >= 4 ? "lbl--sig" : a.s ? "lbl--note" : "lbl--dim");
          if (a.s === 2 || a.s === 3) ctx.label(`zr${zi}`, pj.x, pj.y + 22, a.s === 2 ? "to cleaning group, day shift" : "WhatsApp, fallback e-mail", "lbl--dim");
          if (a.s === 4) ctx.label(`zr${zi}`, pj.x, pj.y + 22, "cleaning seen in zone", "lbl--sig");
        } else if (stage === 5) {
          ctx.label(`z${zi}`, pj.x, pj.y, `${z.id}  mode: fusion`, "lbl--dim");
        }
      });
      if (stage >= 3) {
        const fp = st.project(FLOOR.x + FLOOR.w / 2 - 0.4, 0.05, FLOOR.z + FLOOR.d / 2);
        let cov = 0;
        for (let i = 0; i < covered.length; i++) cov += covered[i];
        const pct = Math.round((cov / covered.length) * 100);
        if (fp.ok) {
          ctx.label("fl", fp.x - 120, fp.y + 6, cleanerOn ? `floor zone ${pct}% mopped` : "floor zone: ankle heatmap", cleanerOn ? "lbl--sig" : "lbl--dim");
          if (cleanerOn && cleanerInFloor(cw)) {
            const mp = st.project(mopHead.position.x, 0.2, mopHead.position.z);
            if (mp.ok) ctx.label("mop", mp.x + 10, mp.y - 30, "mop 0.81, zero-shot", "lbl--note");
          }
        }
      }
      if (stage === 1) ctx.label("fr", 18, 56, "full frame, downscaled: person detector", "lbl--dim");

      lines.flush();
      dim.flush();
      st.render(dt, t);

      // ---- readouts ----
      if (stage === 0) {
        ctx.read("ca", "Camera", "1 existing CCTV stream");
        ctx.read("zn", "Zones drawn", String(Math.min(4, Math.floor(lt / 1.4) + 1)));
        ctx.read("ty", "Zone types", "floor, table, handle, sink, seat, ignore");
        ctx.read("mc", "Material below 0.70", "stays unconfirmed", undefined, true);
      } else if (stage === 1) {
        ctx.read("fr", "Frames seen", String(frames));
        const pct = frames ? Math.min(100, (poseFrames / frames) * 100) : 0;
        ctx.read("pf", "Frames with pose", `${pct.toFixed(0)}%`, pct);
        ctx.read("id", "Nothing happens", "no model runs");
      } else if (stage === 2) {
        ctx.read("ev", "Hand events", String(events));
        ctx.read("mn", "Min dwell for an event", "1 s");
        ctx.read("ho", "Hovers counted as touch", String(hovers), undefined, hovers > 0);
        ctx.read("sr", "Only hands and feet count", "never torso, hips, knees");
      } else if (stage === 3) {
        ZONES.forEach((z, i) => ctx.read(`i${i}`, `Zone ${z.id}  ${z.name}`, String(Math.round(zoneIndex(i) * 100)), zoneIndex(i) * 100, zoneIndex(i) > z.thr));
        ctx.read("cl", "Cloth wipes detected", String(clothSeen));
        ctx.read("mp", "Mop passes detected", String(mopped));
      } else if (stage === 4) {
        ZONES.forEach((z, i) => ctx.read(`a${i}`, `Zone ${z.id}  ${z.sens}`, ALERT[alerts[i].s], undefined, alerts[i].s === 1 || alerts[i].esc > 0));
        ctx.read("w", "Verification window", "30 min, then escalate");
        ctx.read("o", "Open alerts per zone", "one");
      } else {
        ctx.read("sv", "Single view", "hover counts as touch");
        ctx.read("fu", "Fusion", "height under a limit");
        ctx.read("rj", "Hovers rejected", String(rejected));
        ctx.read("ga", "Live per zone only if", "precision clearly better");
      }
      void touches;
    },
    dispose: () => st.dispose(),
  };
};
export default make;
