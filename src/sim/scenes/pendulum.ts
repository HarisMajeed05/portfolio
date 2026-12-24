// Furuta pendulum: a real rotary inverted pendulum, integrated with RK4 from the Lagrangian.
// The trained SAC policy lives in my repo. Here the same plant is driven by an energy swing-up and an LQR
// catch, which is the classic controller the RL policy is compared against.
import { create2d } from "../c2d";
import type { Factory } from "../mount";

// plant parameters in SI units
const R = 0.2, L = 0.12, M = 0.05, JP = 2.6e-4, JR = 0.003, G = 9.81, DT = 0.004, DA = 2e-5;
const a1 = JR + M * R * R, a2 = M * L * L, b = M * R * L, c = M * L * L + JP, mgl = M * G * L;
// LQR gains for (theta, alpha, dtheta, dalpha), solved offline from the linearised plant
const K = [-0.7071, -7.2931, -0.5195, -0.9957];
const TMAX = 0.3;

export type X = [number, number, number, number]; // theta, alpha (0 = up), dtheta, dalpha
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

/** one step of the plant with the swing-up and the catch. The 3D model on the project page uses the same physics */
export function plant(x: X, mode: "swing" | "bal", h = 1 / 250): { x: X; mode: "swing" | "bal" } {
  const al = wrap(x[1]); let tau: number; if (mode === "swing") { const E = 0.5 * c * x[3] * x[3] + mgl * (Math.cos(x[1]) - 1); tau = 35 * E * Math.sign(x[3] * Math.cos(x[1]) + 1e-9) - 0.5 * x[0] - 0.1 * x[2]; if (Math.abs(al) < 0.4 && Math.abs(E) < 0.03 && Math.abs(x[0]) < 2.5) mode = "bal"; } else { tau = -(K[0] * x[0] + K[1] * al + K[2] * x[2] + K[3] * x[3]); if (Math.abs(al) > 1) mode = "swing"; }
  return { x: rk4(x, Math.max(-TMAX, Math.min(TMAX, tau)), h), mode };
}

const make: Factory = (ctx) => {
  const c2 = create2d(ctx), g = c2.g;
  ctx.keepRead = true;
  const tr: number[][] = [];
  // a plain camera: metres in, pixels out
  const pt = (X: number, Y: number, Z: number) => { const a = 0.6, e = 0.36, k = Math.min(ctx.w, ctx.h * 0.95) * 1.5; const u = X * Math.cos(a) - Z * Math.sin(a), d = X * Math.sin(a) + Z * Math.cos(a), f = 1.35 / (1.35 - d); return [ctx.w / 2 + u * k * f, ctx.h * 0.52 - (Y * Math.cos(e) - d * Math.sin(e)) * k * f, f] as const; };
  const line = (A: readonly number[], B: readonly number[], w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); };
  const ring = (r: number, y: number, col: string) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 48; i++) { const q = pt(Math.cos(i * 0.131) * r, y, Math.sin(i * 0.131) * r); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.fill(); };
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
    resize: () => c2.resize(),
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

      const al = wrap(x[1]), LEN = 0.24, jx = R * Math.cos(x[0]), jz = -R * Math.sin(x[0]), s1 = Math.sin(x[1]) * LEN;
      const bw = [jx - s1 * Math.sin(x[0]), Math.cos(x[1]) * LEN, jz - s1 * Math.cos(x[0])]; tr.push(bw); if (tr.length > 70) tr.shift();
      c2.clear(); ring(0.3, -0.3, "rgba(255,247,239,0.08)"); ring(0.12, -0.3, "#efe6f2"); for (let i = 0; i <= 60; i++) ring(0.055, -0.28 + i * 0.0044, i === 60 ? "#a81c86" : "#f3efe8");
      for (let i = 1; i < tr.length; i++) { g.globalAlpha = (i / tr.length) * 0.5; line(pt(tr[i - 1][0], tr[i - 1][1], tr[i - 1][2]), pt(tr[i][0], tr[i][1], tr[i][2]), 5, "#ff4d5e"); } g.globalAlpha = 1;
      const hub = pt(0, 0, 0), jt = pt(jx, 0, jz), bp = pt(bw[0], bw[1], bw[2]), rod = () => { line(jt, bp, 7, "#f0b429"); g.fillStyle = mode === "bal" ? "#ffe6a3" : "#ff4d5e"; g.beginPath(); g.arc(bp[0], bp[1], 17 * bp[2], 0, 7); g.fill(); }, arm = () => { line(hub, jt, 16, "#ff9a3c"); g.fillStyle = "#f3efe8"; for (const q of [hub, jt]) { g.beginPath(); g.arc(q[0], q[1], 12 * q[2], 0, 7); g.fill(); } };
      if (jt[2] > hub[2]) { arm(); rod(); } else { rod(); arm(); }
      ctx.read("mode", "Controller", mode === "off" ? "off" : mode === "swing" ? "swing-up" : "balance", undefined, false);
      ctx.read("al", "Pendulum angle", `${((al * 180) / Math.PI).toFixed(1)} deg`, 100 - (Math.abs(al) / Math.PI) * 100, Math.abs(al) > 0.5);
      ctx.read("tau", "Motor torque", `${tau.toFixed(3)} Nm`, (Math.abs(tau) / TMAX) * 100, Math.abs(tau) >= TMAX * 0.98);
      ctx.read("up", "Time upright", mode === "bal" ? `${(t - lastCatch).toFixed(1)} s` : "0.0 s", undefined);
      ctx.spark("sa", "alpha", al, -Math.PI, Math.PI);
    },
  };
};
export default make;
