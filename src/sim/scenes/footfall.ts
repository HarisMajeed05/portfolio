// Footfall counter: people walk across a plaza, a detector boxes them, a tracker keeps one ID per person, and a counting line
// tallies entries and exits by the side they cross from. Drag the line's ends on the floor to move or tilt it, like the real tool.
import { createStage } from "../gl3d";
import { buildPerson, poseFor } from "../figure";
import type { Pose } from "../figure";
import type { Factory } from "../mount";
import { hash } from "../c2d";

type P = { b: ReturnType<typeof buildPerson>; x: number; z: number; dir: 1 | -1; sp: number; ph: number; id: number; side: number; trail: number[][]; live: boolean };

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  st.cam.dist = 17.5;
  st.goal.dist = 17.5;
  st.goal.pitch = 0.98;
  st.goal.yaw = 0.0;
  st.cam.ty = 0;
  // a paved street with a kerb, so the walkers stand on something
  const paving = st.lit(st.geo.box(26, 0.1, 18), { color: [0.5, 0.52, 0.52], rough: 0.7, spec: 0.15, rim: 0, tiles: 1.2, cast: false });
  paving.position.set(0, -0.05, 0);
  [-1, 1].forEach((d) => {
    const kerb = st.lit(st.geo.box(26, 0.16, 0.3), { color: [0.62, 0.63, 0.62], rough: 0.8, rim: 0 });
    kerb.position.set(0, 0.04, d * 6.3);
  });
  [-1, 1].forEach((d) => {
    const b = st.lit(st.geo.box(10, 1.6, 1.4), { color: [0.46, 0.5, 0.52], rough: 0.7, spec: 0.2, rim: 0.1 });
    b.position.set(0, 0.8, d * 7.2);
    const door = st.lit(st.geo.box(2.6, 1.0, 0.1), { color: [0.08, 0.12, 0.14], emis: [0.05, 0.1, 0.09], rough: 0.1, spec: 1, rim: 0.2 });
    door.position.set(0, 0.5, d * 6.45);
  });
  const A = { x: -3.5, z: 0 }, B = { x: 3.5, z: 0 };
  const hA = st.lit(st.geo.sphere(0.2, 14), { color: ctx.col.sig, emis: [0.2, 0.5, 0.4], rim: 0 });
  const hB = st.lit(st.geo.sphere(0.2, 14), { color: ctx.col.sig, emis: [0.2, 0.5, 0.4], rim: 0 });
  st.accent.push(hA, hB);
  const lineL = st.lines(10, { color: ctx.col.sig, opacity: 1 });
  const lines = st.lines(400, { color: ctx.col.sig, opacity: 0.9 });
  const trailL = st.lines(900, { color: [0.7, 0.8, 0.78], opacity: 0.5 });
  const people: P[] = Array.from({ length: 9 }, (_, i) => ({
    b: buildPerson(st, [0.8, 0.7, 0.6], [[0.33, 0.62, 0.55], [0.82, 0.84, 0.84], [0.8, 0.55, 0.35], [0.4, 0.5, 0.75]][i % 4] as any, {
      skin: [[0.82, 0.62, 0.5], [0.55, 0.38, 0.28], [0.7, 0.52, 0.4]][i % 3] as any,
      hair: [[0.08, 0.06, 0.05], [0.25, 0.16, 0.1], [0.12, 0.1, 0.1]][i % 3] as any,
      trousers: [[0.15, 0.17, 0.24], [0.28, 0.25, 0.22], [0.12, 0.12, 0.14]][i % 3] as any,
    }),
    x: 0, z: 0, dir: 1, sp: 1, ph: i * 2, id: 0, side: 0, trail: [], live: false,
  }));
  const blobs = people.map(() => st.blob(0.4, 0.5));
  let nextId = 1, spawn = 0, stage = 0, t0 = 0, time = 0;
  let inN = 0, outN = 0;
  let drag: "A" | "B" | null = null;
  const side = (x: number, z: number) => (B.x - A.x) * (z - A.z) - (B.z - A.z) * (x - A.x);
  const respawn = (p: P) => {
    p.dir = hash(nextId * 1.7) < 0.5 ? 1 : -1;
    p.x = (hash(nextId * 3.1) - 0.5) * 7;
    p.z = -p.dir * 6;
    p.sp = 0.9 + hash(nextId * 2.3) * 0.5;
    p.id = nextId++;
    p.trail = [];
    p.live = true;
    p.side = Math.sign(side(p.x, p.z));
  };

  // grab an endpoint when the pointer goes down near it, before the orbit control sees the event
  const near = (px: number, py: number) => {
    for (const [k, pt] of [["A", A], ["B", B]] as const) {
      const pr = st.project(pt.x, 0.1, pt.z);
      if (pr.ok && Math.hypot(pr.x - px, pr.y - py) < 30) return k;
    }
    return null;
  };
  const down = (e: PointerEvent) => {
    if (stage < 2) return;
    const r = ctx.canvas.getBoundingClientRect();
    const k = near(e.clientX - r.left, e.clientY - r.top);
    if (k) {
      drag = k;
      ctx.pointer.capture = true;
      ctx.canvas.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
    }
  };
  ctx.canvas.addEventListener("pointerdown", down, true);
  const up = () => {
    drag = null;
    ctx.pointer.capture = false;
  };
  addEventListener("pointerup", up);
  ctx.action("tilt", "Tilt line", () => {
    A.x = -3.2; A.z = -2.2; B.x = 3.2; B.z = 2.2;
    ctx.log("line redrawn at an angle, counts keep working");
  });
  ctx.action("flat", "Reset line", () => {
    A.x = -3.5; A.z = 0; B.x = 3.5; B.z = 0;
  });

  return {
    dwell: 10,
    resize: () => st.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["YOLO11 / RT-DETR finds people in each frame", "ByteTrack keeps one ID per person", "drag the line ends on the floor to place it", "entries and exits counted apart, CPU only"][i]);
    },
    update(dt, t) {
      time = t;
      spawn -= dt;
      if (spawn <= 0) {
        const p = people.find((q) => !q.live);
        if (p) {
          respawn(p);
          spawn = 0.9 + hash(nextId) * 0.9;
        }
      }
      if (drag && ctx.pointer.down) {
        const f = st.floorPoint(ctx.pointer.x, ctx.pointer.y, 0);
        const pt = drag === "A" ? A : B;
        pt.x = Math.max(-5, Math.min(5, f.x));
        pt.z = Math.max(-4, Math.min(4, f.z));
      }
      lines.clear();
      trailL.clear();
      const shown = stage >= 0;
      people.forEach((p, i) => {
        if (!p.live) {
          p.b.show(false);
          blobs[i].visible = false;
          return;
        }
        p.b.show(true);
        blobs[i].visible = true;
        p.z += p.dir * p.sp * dt * 1.2;
        p.x += Math.sin(t * 0.6 + p.id) * dt * 0.15;
        p.ph += dt * 6 * p.sp;
        const heading = p.dir > 0 ? 0 : Math.PI;
        const pose: Pose = poseFor(p.x, p.z, heading, p.ph, 1);
        p.b.apply(pose);
        blobs[i].position.set(p.x, 0.01, p.z);
        // crossing test against the counting line
        const s = Math.sign(side(p.x, p.z));
        if (s !== p.side) {
          const tt = ((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / ((B.x - A.x) ** 2 + (B.z - A.z) ** 2);
          if (tt >= 0 && tt <= 1) {
            const entering = p.side < 0;
            if (entering) inN++;
            else outN++;
            if (stage >= 3) ctx.log(`id ${p.id} crossed, ${entering ? "IN" : "OUT"}`, !entering);
          }
          p.side = s;
        }
        if (Math.abs(p.z) > 6.3) p.live = false;
        // overlays
        const tracked = stage >= 1;
        p.trail.push([p.x, 0.03, p.z]);
        if (p.trail.length > 60) p.trail.shift();
        if (tracked) for (let k = 1; k < p.trail.length; k++) trailL.seg(p.trail[k - 1][0], 0.03, p.trail[k - 1][2], p.trail[k][0], 0.03, p.trail[k][2]);
        lines.box(p.x, 0.9, p.z, 0.9, 1.9, 0.8, ctx.col.sig);
        const pr = st.project(p.x, 1.95, p.z);
        if (pr.ok) ctx.label(`p${i}`, pr.x - 18, pr.y - 20, tracked ? `id ${p.id}` : `person ${(0.88 + hash(p.id) * 0.1).toFixed(2)}`, tracked ? "lbl--sig" : "");
      });
      lines.flush();
      trailL.flush();
      lineL.clear();
      hA.visible = hB.visible = stage >= 2;
      if (stage >= 2) {
        lineL.seg(A.x, 0.03, A.z, B.x, 0.03, B.z);
        // arrow showing which side counts as IN
        const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
        const nx = -(B.z - A.z), nz = B.x - A.x;
        const nl = Math.hypot(nx, nz) || 1;
        lineL.seg(mx, 0.03, mz, mx + (nx / nl) * 1.2, 0.03, mz + (nz / nl) * 1.2);
        hA.position.set(A.x, 0.1, A.z);
        hB.position.set(B.x, 0.1, B.z);
      }
      lineL.flush();
      st.render(dt, t, !drag);

      if (stage >= 2) {
        const m = st.project((A.x + B.x) / 2, 0.1, (A.z + B.z) / 2);
        if (m.ok) ctx.label("ln", m.x + 8, m.y - 10, "counting line", "lbl--sig");
      }
      if (stage === 3) {
        const m = st.project(B.x, 0.3, B.z);
        if (m.ok) ctx.label("tally", m.x + 14, m.y + 4, `IN ${inN}   OUT ${outN}`, "lbl--sig");
      }
      const live = people.filter((p) => p.live).length;
      ctx.read("tr", "Active tracks", String(live));
      ctx.read("in", "IN", String(inN), Math.min(100, inN * 5));
      ctx.read("out", "OUT", String(outN), Math.min(100, outN * 5));
      ctx.read("hw", "Runs on", "CPU");
    },
    dispose() {
      ctx.canvas.removeEventListener("pointerdown", down, true);
      removeEventListener("pointerup", up);
      st.dispose();
    },
  };
};
export default make;
