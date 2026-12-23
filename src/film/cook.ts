// The kitchen worker used in two scenes: hygiene and Orzeh.
import { Euler, Quaternion, Vector3 } from "three"; import { BASE, Human, kit } from "./human"; import { moves, pose } from "./moves"; import { clamp, damp, smooth } from "./stage"; import { real, seen } from "./look";
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z), DOWN = V(0, -1, 0);
export async function cook(c: { hand: string; arm: string; body: string; cap: string; apron: string; low: string; skin: string }) {
  const M = { skin: real("#6e625a", .5), cloth: real("#8f8d88", .9, { crease: .007, scale: 15, sheen: .3 }), dark: real("#1b1c1f", .8, { crease: .003, scale: 16 }), apron: real("#1c1e22", .78, { crease: .004, scale: 11 }), cap: real("#24262a", .85, { crease: .002, scale: 40 }), glove: real("#101113", .3, { crease: .0008, scale: 60 }) };
  const h = new Human(await kit("cook"), M), S: Record<string, string> = { skin: c.skin, cloth: c.arm, dark: c.low, apron: c.apron, cap: c.cap, glove: c.hand }; for (const [k, m] of Object.entries(h.meshes)) m.userData.seen = seen(S[k]); const a = V(0, 0, 0);
  const rec = await moves(`${BASE}/data/cook.bin`), P = pose(), LR = ["L", "R"] as const, A = h.len[h.id.armL] + h.len[h.id.foreL], ank = h.bind[h.id.footL].y, d = new Quaternion(), e = new Euler(), pole = V(0, 0, 0), q = new Quaternion(), one = new Quaternion();
  const foot = { L: { p: V(.12, ank, 0), a: V(0, 0, 0), b: V(0, 0, 0), k: 1 }, R: { p: V(-.14, ank, -.09), a: V(0, 0, 0), b: V(0, 0, 0), k: 1 } }, st = { x: 0, z: 0, lean: .1, yaw: 0, roll: 0 }, PART = [.35, .7, 1, .8, .55];
  /** the body does what a real person did at a counter. On top of that it steps to where the work is and leans only as far as the arms need */
  const work = (dt: number, t: number, o: { x: number; z?: number; L: Vector3; R: Vector3; track?: string; speed?: number }) => {
    const T = rec[o.track ?? "dough"]; T.at(t * (o.speed ?? 1), P); st.x = damp(st.x, o.x, 3.2, dt); st.z = damp(st.z, o.z ?? 0, 3.2, dt);
    // one foot after the other, and only when the body has moved away from it
    for (const s of LR) { const f = foot[s], r = foot[s === "L" ? "R" : "L"], hx = st.x + (s === "L" ? .12 : -.14), hz = st.z + (s === "L" ? 0 : -.09); if (f.k >= 1 && r.k > .8 && Math.hypot(hx - f.p.x, hz - f.p.z) > .09) { f.k = 0; f.a.copy(f.p); f.b.set(hx + (o.x - st.x) * .5, ank, hz); } if (f.k < 1) { f.k = Math.min(1, f.k + dt / .34); f.p.lerpVectors(f.a, f.b, smooth(0, 1, f.k)); f.p.y = ank + Math.sin(f.k * Math.PI) * .045; } P[s].copy(f.p).divideScalar(h.scale); }
    let far = -1; for (const s of LR) far = Math.max(far, h.wp[h.id["arm" + s]].distanceTo(o[s]) - A * .93); st.lean = damp(st.lean, clamp(st.lean + far * 2, -.06, 1.05), 9, dt); st.yaw = damp(st.yaw, clamp((o.R.z - o.L.z) * .8, -.45, .45), 6, dt); st.roll = damp(st.roll, clamp(((o.L.x + o.R.x) / 2 - st.x) * -.45, -.22, .22), 5, dt);
    const turn = (k: number) => d.setFromEuler(e.set(st.lean * k, st.yaw * k, st.roll * k)); for (let i = 0; i < 5; i++) P.q[i].premultiply(turn(PART[i])); for (const i of [5, 6, 7, 8, 9, 10, 11, 12]) P.q[i].premultiply(turn(1)); P.mid.x += st.x; P.mid.z += st.z - Math.sin(Math.max(0, st.lean)) * .1; P.mid.y -= Math.max(0, st.lean) * .02; h.play(P);
    for (const s of LR) { const k = s === "L" ? 1 : -1, i = h.id["clav" + s], j = h.id["arm" + s]; const need = clamp((h.wp[j].distanceTo(o[s]) - A * .9) / .1); if (need > 0) { a.copy(h.wp[j]).sub(h.wp[i]).normalize(); pole.copy(o[s]).sub(h.wp[i]).normalize(); q.setFromUnitVectors(a, pole); h.world("clav" + s, q.slerp(one.identity(), 1 - .16 * need).multiply(h.wq[i]).clone()); } h.reach("arm", s, o[s], pole.set(k * .55, -.8, -.5)); }
  };
  return { h, work, st, M, rec };
}
