// GestVox: a hand drawn from its 21 landmarks, moving through the gestures that run the PC.
import { Color, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from "three";
import { Ribbons } from "../ribbons";
import { backdrop, damp, lerp, pal, smooth, type World } from "../stage";
// curl of thumb, index, middle, ring, little finger, then how far they spread
const POSES = [[.05, 0, .02, .04, .06, 1], [.7, 0, 1, 1, 1, .3], [.75, 0, 0, 1, 1, .8], [.62, .52, .1, .12, .14, .6], [1, 1, 1, 1, 1, .1], [0, 1, 1, 1, 1, .2]];
export function hand(gl: WebGLRenderer, small: boolean): World {
  const colours = pal("#080512", "#2a1166", "#6a4cff", "#ffd9c2"), scene = new Scene(), camera = new PerspectiveCamera(30, 1.6, .1, 60), bg = backdrop(colours, { zoom: .3, light: .42, contrast: 1.6, seed: 83, mask: "(1. - smoothstep(.1, 1.05, distance(v, vec2(.74, .5)))) * mix(.15, 1., smoothstep(0., .6, v.x)) + .04" }), R = new Ribbons(1900); scene.add(bg, R.mesh);
  const base = [[-.34, .28, .05], [-.27, .92, 0], [-.05, 1.0, 0], [.16, .94, 0], [.35, .8, 0]], len = [[.36, .3, .24], [.42, .27, .21], [.46, .31, .22], [.43, .29, .21], [.33, .21, .18]], fan = [.95, .16, .02, -.13, -.3], cur = POSES[0].slice(), P = Array.from({ length: 21 }, () => new Vector3()), HIST: Vector3[][] = [], A = new Color("#8f7bff"), B = new Color("#ffcfae"), c = new Color(), t1 = new Vector3(), t2 = new Vector3(); let side = 1, mx = 0, my = 0, acc = 0;
  const solve = () => { P[0].set(0, 0, 0); for (let f = 0; f < 5; f++) { const o = f * 4 + 1; P[o].fromArray(base[f]); let x = P[o].x, y = P[o].y, z = P[o].z, an = 0; const sp = fan[f] * lerp(.35, 1, cur[5]) - (f ? 0 : cur[0] * 1.0); for (let k = 0; k < 3; k++) { an += cur[f] * (f ? [1.45, 1.6, 1.05][k] : [.3, .5, .6][k]) + .06; const l = len[f][k], up = Math.cos(an) * l; x -= Math.sin(sp) * up; y += Math.cos(sp) * up; z += Math.sin(an) * l; P[o + 1 + k].set(x, y, z); } } };
  const LINKS: number[][] = [[0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17]]; for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) LINKS.push([f * 4 + 1 + k, f * 4 + 2 + k]);
  return { scene, camera, pal: colours, bloom: .6, resize(w, h) { bg.u.uA.value = R.asp.value = w / h; side = smooth(.7, 1.5, w / h); camera.fov = lerp(40, 30, side); camera.setViewOffset(w, h, -w * .2 * side, h * lerp(.215, 0, side), w, h); },
    update(dt, t, p, ptr) {
      bg.u.uT.value = t; mx = damp(mx, ptr.x, 2.5, dt); my = damp(my, ptr.y, 2.5, dt); const g = POSES[Math.floor(t / 2.2) % POSES.length]; for (let i = 0; i < 6; i++) cur[i] = damp(cur[i], g[i], 5.5, dt); solve(); acc += dt; if (acc > .05) { acc = 0; HIST.unshift(P.map((x) => x.clone())); if (HIST.length > 22) HIST.pop(); }
      R.begin(); HIST.forEach((H, i) => { if (i % 2) return; const k = Math.pow(1 - i / 22, 2) * .22, z = -(i + 1) * .035; for (const [a, b] of LINKS) { t1.copy(H[a]); t2.copy(H[b]); t1.z += z; t2.z += z; R.line(t1, t2, .009, A, k); } }); for (const f of [4, 8, 12, 16, 20]) for (let i = 0; i < HIST.length - 1; i++) { const v = Math.min(1, HIST[i][f].distanceTo(HIST[i + 1][f]) * 6), z = -i * .035; t1.copy(HIST[i][f]); t2.copy(HIST[i + 1][f]); t1.z += z; t2.z += z - .035; R.line(t1, t2, .008 + v * .02, c.copy(A).lerp(B, v), v * Math.pow(1 - i / 22, 1.4)); }
      for (const n of [9, 13]) R.line(P[0], P[n], .014, A, .7); for (let i = 1; i < 6; i++) for (const [m, n] of [[5, 9], [9, 13], [13, 17]]) { t1.copy(P[0]).lerp(P[m], i / 6); t2.copy(P[0]).lerp(P[n], i / 6); R.line(t1, t2, .008, A, .45); }
      for (const [a, b] of LINKS) R.line(P[a], P[b], .03, c.copy(A).lerp(B, .45), 1); P.forEach((q, i) => { t1.copy(q); t1.x += .0005; R.line(q, t1, i % 4 === 0 && i ? .085 : .055, B, 1.25); }); R.end();
      const an = lerp(-.7, .25, smooth(-.3, 1.2, p)) + mx * .35 + Math.sin(t * .4) * .12, D = 6.1 * lerp(1.15, 1, side); camera.position.set(Math.sin(an) * D, .95 - my * .8, Math.cos(an) * D); camera.lookAt(0, .92, 0);
    } };
}
