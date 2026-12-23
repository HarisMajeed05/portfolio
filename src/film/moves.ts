// Movements recorded from real people in a motion capture studio. tools turned them into one small file: a rotation for every bone, the hips and both ankles.
import { Quaternion, Vector3 } from "three";
type Head = { bones: string[]; hz: number; tracks: ({ n: string; f: number; at: number } & Record<string, any>)[] };
export type Pose = { q: Quaternion[]; mid: Vector3; L: Vector3; R: Vector3 }; const t1 = new Quaternion();
export const pose = (n = 19): Pose => ({ q: Array.from({ length: n }, () => new Quaternion()), mid: new Vector3(), L: new Vector3(), R: new Vector3() });
export class Track {
  constructor(public d: Float32Array, public f: number, public n: number, public hz: number, public x: Record<string, any>) {} get time() { return (this.f - 1) / this.hz; }
  /** the pose at a time in seconds, always looped */
  at(t: number, o: Pose) { const W = this.n * 4 + 9, k = ((((t * this.hz) % (this.f - 1)) + this.f - 1) % (this.f - 1)), i = Math.floor(k), u = k - i, a = i * W, b = a + W, d = this.d; for (let j = 0; j < this.n; j++) o.q[j].fromArray(d, a + j * 4).slerp(t1.fromArray(d, b + j * 4), u); const p = this.n * 4, r = (v: Vector3, e: number) => v.set(d[a + e] + (d[b + e] - d[a + e]) * u, d[a + e + 1] + (d[b + e + 1] - d[a + e + 1]) * u, d[a + e + 2] + (d[b + e + 2] - d[a + e + 2]) * u); r(o.mid, p); r(o.L, p + 3); r(o.R, p + 6); return o; }
}
export const mix = (a: Pose, b: Pose, k: number) => { for (let i = 0; i < a.q.length; i++) a.q[i].slerp(b.q[i], k); a.mid.lerp(b.mid, k); a.L.lerp(b.L, k); a.R.lerp(b.R, k); return a; };
export async function moves(url: string): Promise<Record<string, Track>> {
  const buf = await fetch(url).then((r) => new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), l = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l))) as Head, o: Record<string, Track> = {}, n = h.bones.length, W = n * 4 + 9;
  for (const t of h.tracks) { const s = new Int16Array(buf.slice(4 + l + t.at, 4 + l + t.at + t.f * W * 2)), d = new Float32Array(t.f * W); for (let c = 0; c < W; c++) { let a = 0; for (let f = 0; f < t.f; f++) { a += s[c * t.f + f]; d[f * W + c] = a / (c < n * 4 ? 32000 : 4000); } } o[t.n] = new Track(d, t.f, n, h.hz, t); } return o;
}
