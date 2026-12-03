// Furuta pendulum: a real rotary inverted pendulum, integrated with RK4 from the Lagrangian.
// The trained SAC policy lives in my repo. Here the same plant is driven by an energy swing-up and an LQR
// catch, which is the classic controller the RL policy is compared against.
import { Transform } from "ogl";
import { createStage } from "../gl3d";
import type { Factory } from "../mount";

// plant parameters in SI units
const R = 0.2, L = 0.12, M = 0.05, JP = 2.6e-4, JR = 0.003, G = 9.81, DT = 0.004, DA = 2e-5;
const a1 = JR + M * R * R, a2 = M * L * L, b = M * R * L, c = M * L * L + JP, mgl = M * G * L;
// LQR gains for (theta, alpha, dtheta, dalpha), solved offline from the linearised plant
const K = [-0.7071, -7.2931, -0.5195, -0.9957];
const TMAX = 0.3;
const S = 12; // world units per metre

type X = [number, number, number, number]; // theta, alpha (0 = up), dtheta, dalpha
function deriv(x: X, tau: number): X {
  const [, al, w, be] = x;
  const s = Math.sin(al), co = Math.cos(al);
  const m11 = a1 + a2 * s * s, m12 = b * co, m22 = c;
  const r1 = tau - 0.004 * w - 2 * a2 * s * co * be * w + b * s * be * be;
  const r2 = a2 * s * co * w * w + mgl * s - DA * be;
  const det = m11 * m22 - m12 * m12;
  return [w, be, (r1 * m22 - m12 * r2) / det, (m11 * r2 - m12 * r1) / det];
}
function rk4(x: X, tau: number, h: number): X {
  const add = (p: X, d: X, k: number): X => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k, p[3] + d[3] * k];
  const k1 = deriv(x, tau), k2 = deriv(add(x, k1, h / 2), tau), k3 = deriv(add(x, k2, h / 2), tau), k4 = deriv(add(x, k3, h), tau);
  return [0, 1, 2, 3].map((i) => x[i] + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])) as X;
}
const wrap = (a: number) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;

const make: Factory = (ctx) => {
  const st = createStage(ctx);
  ctx.keepRead = true;
  st.cam.dist = 13;
  st.goal.dist = 13;
  st.cam.ty = 2.4;
  st.goal.yaw = 0.8;
  const mat = { steel: [0.62, 0.68, 0.7] as [number, number, number], dark: [0.16, 0.19, 0.2] as [number, number, number] };

  // floor and bench
  // a lab bench plate, a cast base with a step, a black motor can and a steel collar
  const plate = st.lit(st.geo.box(7, 0.12, 5), { color: [0.55, 0.58, 0.6], metal: 1, rough: 0.38, spec: 0.7, rim: 0.05, cast: false });
  plate.position.y = -0.06;
  const base = st.lit(st.geo.lathe([[0.001, 0], [1.35, 0], [1.35, 0.14], [1.2, 0.2], [1.1, 0.5], [0.001, 0.5]], 48), { color: [0.12, 0.13, 0.14], metal: 0.6, rough: 0.38, spec: 0.6, rim: 0.1 });
  const motor = st.lit(st.geo.lathe([[0.001, 0.5], [0.6, 0.5], [0.6, 1.35], [0.52, 1.4], [0.001, 1.4]], 40), { color: [0.07, 0.08, 0.09], metal: 0.5, rough: 0.3, spec: 0.8, rim: 0.1 });
  const collar = st.lit(st.geo.cyl(0.4, 0.4, 0.14, 36), { color: [0.78, 0.8, 0.82], metal: 1, rough: 0.2, spec: 0.9, rim: 0.05 });
  collar.position.y = 1.45;
  st.blob(2.6, 0.55);

  // the arm turns about the vertical axis, the pendulum turns about the arm
  const armPivot = new Transform();
  armPivot.setParent(st.scene);
  const arm = st.lit(st.geo.box(R * S, 0.2, 0.24), { color: [0.82, 0.84, 0.86], metal: 1, rough: 0.28, spec: 0.9, rim: 0.05 }, armPivot);
  arm.position.set((R * S) / 2, 0, 0);
  const hub = st.lit(st.geo.cyl(0.3, 0.3, 0.36, 32), { color: [0.1, 0.11, 0.12], metal: 0.6, rough: 0.3, spec: 0.8, rim: 0.1 }, armPivot);
  const joint = st.lit(st.geo.sphere(0.2, 24), { color: [0.1, 0.11, 0.12], metal: 0.6, rough: 0.3, spec: 0.8, rim: 0.1 }, armPivot);
  joint.position.set(R * S, 0, 0);
  const pend = new Transform();
  pend.setParent(armPivot);
  pend.position.set(R * S, 0, 0);
  const rod = st.lit(st.geo.cyl(0.07, 0.07, 0.25 * S, 12), { color: [0.9, 0.92, 0.94], metal: 1, rough: 0.18, spec: 1, rim: 0.05 }, pend);
  rod.position.y = (0.25 * S) / 2 - 0.2;
  const bob = st.lit(st.geo.sphere(0.24, 20), { color: ctx.col.sig, emis: [0.04, 0.1, 0.08], metal: 0.3, rough: 0.12, spec: 1, rim: 0.2 }, pend);
  bob.position.y = 0.25 * S - 0.2;
  armPivot.position.y = 1.5;
  st.accent.push(rod, bob);
  const bobLight = st.u(bob);
  const trail = st.lines(120, { color: ctx.col.sig, opacity: 0.8 });
  const tr: number[][] = [];

  let x: X = [0, Math.PI + 0.03, 0, 0];
  let mode: "off" | "swing" | "bal" = "off";
  let push = 0;
  let lastCatch = 0;
  let tau = 0;
  let stage = 0;
  let acc = 0;
  let pushT = 0;
  let catches = 0;
  const E0 = () => 0.5 * c * x[3] * x[3] + mgl * (Math.cos(x[1]) - 1);

  const doPush = (mag = 3.2) => {
    x[3] += (Math.random() < 0.5 ? -1 : 1) * mag;
    ctx.log(`disturbance: dalpha += ${mag.toFixed(1)} rad/s`, true);
  };
  const reset = () => {
    x = [0, Math.PI + 0.03, 0, 0];
    mode = stage === 0 ? "off" : "swing";
    tr.length = 0;
    ctx.log("episode reset, pendulum hanging");
  };
  ctx.action("push", "Push it", () => doPush(3.6));
  ctx.action("reset", "Reset", reset);

  return {
    dwell: 9,
    stage(i) {
      stage = i;
      if (i === 0) {
        mode = "off";
      } else if (mode === "off") mode = "swing";
      if (i === 0) ctx.log("env: Gymnasium Furuta, obs [theta, alpha, dtheta, dalpha]");
      if (i === 1) ctx.log("controller on: energy swing-up, then catch");
      if (i === 2) ctx.log("random pushes every ~3 s");
      if (i === 3) ctx.log("policy.h: dependency-free C, one function call");
    },
    resize: () => st.resize(),
    update(dt, t) {
      // physics runs at a fixed step, a bit under real time so the swing-up is easy to follow
      acc += Math.min(dt, 0.05) * 0.8;
      while (acc >= 1 / 250) {
        acc -= 1 / 250;
        const al = wrap(x[1]);
        if (mode === "off") tau = 0;
        else if (mode === "swing") {
          const E = E0();
          tau = 35 * E * Math.sign(x[3] * Math.cos(x[1]) + 1e-9) - 0.5 * x[0] - 0.1 * x[2];
          tau = Math.max(-TMAX, Math.min(TMAX, tau));
          if (Math.abs(al) < 0.4 && Math.abs(E) < 0.03 && Math.abs(x[0]) < 2.5) {
            mode = "bal";
            lastCatch = t;
            catches++;
            ctx.log(`caught at theta ${x[0].toFixed(2)} rad, handing over to balance`);
          }
        } else {
          const u = -(K[0] * x[0] + K[1] * al + K[2] * x[2] + K[3] * x[3]);
          tau = Math.max(-TMAX, Math.min(TMAX, u));
          if (Math.abs(al) > 1.0) {
            mode = "swing";
            ctx.log("pendulum fell, swinging up again", true);
          }
        }
        x = rk4(x, tau, 1 / 250);
        if (mode === "off") x[3] *= 0.9995;
      }
      if (stage === 2 && mode === "bal" && t - pushT > 3.2) {
        pushT = t;
        doPush(2.4 + Math.random() * 1.6);
      }
      if (stage === 0 && Math.abs(x[3]) < 0.02 && Math.random() < dt * 0.4) x[3] += (Math.random() - 0.5) * 1.5;

      armPivot.rotation.y = x[0];
      pend.rotation.x = -x[1];
      const al = wrap(x[1]);
      bobLight.uEmis.value = mode === "bal" ? [0.12, 0.3, 0.25] : [0.03, 0.06, 0.05];

      // a short trail behind the bob
      const lb = 0.25 * S - 0.2;
      const bw = [R * S * Math.cos(x[0]) - Math.sin(x[1]) * Math.sin(x[0]) * lb, 1.5 + Math.cos(x[1]) * lb, -R * S * Math.sin(x[0]) - Math.sin(x[1]) * Math.cos(x[0]) * lb];
      tr.push(bw);
      if (tr.length > 60) tr.shift();
      trail.clear();
      for (let i = 1; i < tr.length; i++) trail.seg(tr[i - 1][0], tr[i - 1][1], tr[i - 1][2], tr[i][0], tr[i][1], tr[i][2]);
      trail.flush();

      st.render(dt, t, false);
      const p = st.project(bw[0], bw[1] + 0.5, bw[2]);
      if (p.ok) ctx.label("a", p.x + 10, p.y - 10, `alpha ${((al * 180) / Math.PI).toFixed(1)} deg`, mode === "bal" ? "lbl--sig" : "");
      const q = st.project(R * S * Math.cos(x[0]), 1.9, -R * S * Math.sin(x[0]));
      if (q.ok) ctx.label("th", q.x + 8, q.y - 22, `theta ${((x[0] * 180) / Math.PI).toFixed(0)} deg`, "lbl--dim");

      ctx.read("mode", "Controller", mode === "off" ? "off" : mode === "swing" ? "swing-up" : "balance", undefined, false);
      ctx.read("al", "Pendulum angle", `${((al * 180) / Math.PI).toFixed(1)} deg`, 100 - (Math.abs(al) / Math.PI) * 100, Math.abs(al) > 0.5);
      ctx.read("tau", "Motor torque", `${tau.toFixed(3)} Nm`, (Math.abs(tau) / TMAX) * 100, Math.abs(tau) >= TMAX * 0.98);
      ctx.read("up", "Time upright", mode === "bal" ? `${(t - lastCatch).toFixed(1)} s` : "0.0 s", undefined);
      ctx.spark("sa", "alpha", al, -Math.PI, Math.PI);
    },
    dispose: () => st.dispose(),
  };
};
export default make;
