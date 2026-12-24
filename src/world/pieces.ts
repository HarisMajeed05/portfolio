// What the story models are made of: blocks, balls, rods and printed cards. A model only says where everything should be right now.
// The pieces travel there by themselves, and whatever is not mentioned any more shrinks away.
import { BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, NoColorSpace, Quaternion, SphereGeometry, Vector3, type BufferGeometry, type Object3D, type Ray } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { slab, solid, type Lamp } from "./mats"; import { Human, kit, roomX } from "./human"; import { moves, pose } from "./moves"; import { BASE, V, type Mark, type Stroke } from "./util";
const eu = new Euler(), q = new Quaternion(), m4 = new Matrix4(), p = V(), s = V(), UP = V(0, 1, 0), d = V();
export type At = [number, number, number];
/** a corner of a block is the same size on a coin and on a wall, whatever the block is scaled to */
const block = () => { const g = new RoundedBoxGeometry(1, 1, 1, 2, .1), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < c.length; i++) c[i] = Math.sign(P.array[i]); const a = new InstancedBufferAttribute(c, 3); void a; g.setAttribute("corner", new (P.constructor as any)(c, 3)); return g; };
const ROUND = "vec3 ls = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz)) + 1e-5; float rr = min(.014, .5 * min(ls.x, min(ls.y, ls.z))); p = corner * (.5 - rr / ls) + normal * rr / ls; m = m / ls;", EVEN = "vec3 ls = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz)) + 1e-5; m = m / (ls * ls) * ls.x;";
/** coloured pieces are printed in layers and count as something the camera notices */
const LAYERS = "float sat = max(ic.r, max(ic.g, ic.b)) - min(ic.r, min(ic.g, ic.b)); wh = mix(.34, 1., step(.14, sat)); float ly = w.y / .026, fw = fwidth(ly); c *= 1. - .34 * step(.14, sat) * smoothstep(.68, .68 + fw, fract(ly)) * (1. - smoothstep(.25, .6, fw)) * step(abs(N.y), .75);";
export class Pieces {
  to: Float32Array; now: Float32Array; on: Uint8Array; speed = 5.5; fresh = true;
  constructor(public mesh: InstancedMesh, public n: number, private pal: Color[]) { this.to = new Float32Array(n * 13); this.now = new Float32Array(n * 13); this.on = new Uint8Array(n); mesh.frustumCulled = false; mesh.setColorAt(0, pal[0]); for (let i = 0; i < n; i++) this.to[i * 13 + 9] = this.now[i * 13 + 9] = 1; }
  /** centre, size, colour, turn */
  put(i: number, x: number, y: number, z: number, w: number, h: number, l: number, c = 1, rx = 0, ry = 0, rz = 0) { if (i >= this.n) return; const o = this.to, k = i * 13; o[k] = x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = w; o[k + 4] = h; o[k + 5] = l; if (rx || ry || rz) q.setFromEuler(eu.set(rx, ry, rz)); else q.identity(); o[k + 6] = q.x; o[k + 7] = q.y; o[k + 8] = q.z; o[k + 9] = q.w; const a = this.pal[c]; o[k + 10] = a.r; o[k + 11] = a.g; o[k + 12] = a.b; this.on[i] = 1; }
  /** a stick from one point to another */
  rod(i: number, a: At, b: At, r: number, c = 1) { if (i >= this.n) return; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = d.length() || 1e-4; this.put(i, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, l, r, c); q.setFromUnitVectors(UP, d.divideScalar(l)); const k = i * 13, o = this.to; o[k + 6] = q.x; o[k + 7] = q.y; o[k + 8] = q.z; o[k + 9] = q.w; }
  at(i: number): At { return [this.now[i * 13], this.now[i * 13 + 1], this.now[i * 13 + 2]]; }
  step(dt: number) {
    const { to, now, on } = this; for (let i = 0; i < this.n; i++) { const k = i * 13, e = this.fresh ? 1 : 1 - Math.exp(-this.speed * (.7 + .6 * ((i * .618) % 1)) * dt); if (!on[i]) to[k + 3] = to[k + 4] = to[k + 5] = 0; else if (now[k + 3] + now[k + 4] + now[k + 5] < .004) for (let j = 0; j < 13; j++) if (j < 3 || j > 5) now[k + j] = to[k + j];
      let dot = 0; for (let j = 6; j < 10; j++) dot += now[k + j] * to[k + j]; const f = dot < 0 ? -1 : 1; for (let j = 0; j < 13; j++) now[k + j] += (to[k + j] * (j > 5 && j < 10 ? f : 1) - now[k + j]) * e;
      this.mesh.setMatrixAt(i, m4.compose(p.fromArray(now, k), q.fromArray(now, k + 6).normalize(), s.fromArray(now, k + 3))); (this.mesh.instanceColor!.array as Float32Array).set(now.subarray(k + 10, k + 13), i * 3); on[i] = 0; }
    this.fresh = false; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
  }
}
export type People = { walk(i: number, x: number, z: number, ry: number, k?: number, y?: number): void; box(i: number): Vector3[]; feet(i: number): Vector3 };
/** b: chapter, t: time, T: time since this chapter began, dt */
export type Frame = (b: number, t: number, T: number, dt: number) => void; export type Model = (K: Kit) => Frame | Promise<Frame>;
export class Kit {
  group = new Group(); cast: Object3D[] = []; marks: Mark[] = []; strokes: Stroke[] = []; all: Pieces[] = []; pal: Color[]; ray: Ray | null = null; /** the room the pieces join */ base: { marks(): Mark[]; lab?: { heat?: Float32Array } } | null = null; private late: (() => void)[] = [];
  hex = getComputedStyle(document.documentElement).getPropertyValue("--mark").trim() || "#b3560b";
  constructor(public lp: Lamp, public small: boolean, public tall: boolean, o: At) { this.group.position.set(...o); const c = lp.tone.value, w = new Color(.78, .74, .68); this.pal = [c.clone(), w, new Color(.035, .032, .036), new Color(.42, .39, .36), c.clone().multiplyScalar(.4), c.clone().lerp(w, .55), new Color(.6, .5, .38), new Color(.2, .185, .175)]; }
  private add(g: BufferGeometry, n: number, m: ReturnType<typeof solid>) { const o = new InstancedMesh(g, m, n), P = new Pieces(o, n, this.pal); this.group.add(o); this.cast.push(o); this.all.push(P); return P; }
  box(n: number) { return this.add(block(), n, solid(this.lp, { color: new Color(1, 1, 1), vpars: "attribute vec3 corner;", vert: ROUND, frag: LAYERS })); }
  ball(n: number) { return this.add(new SphereGeometry(.5, 24, 16), n, solid(this.lp, { color: new Color(1, 1, 1), vert: EVEN, frag: LAYERS })); }
  cyl(n: number, sides = 40, top = .5) { return this.add(new CylinderGeometry(top, .5, 1, sides), n, solid(this.lp, { color: new Color(1, 1, 1), vert: EVEN, frag: LAYERS })); }
  roof(n: number) { return this.add(new ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4).toNonIndexed(), n, solid(this.lp, { color: new Color(1, 1, 1), vert: EVEN, frag: LAYERS })); }
  /** thin boards with a picture on both sides. draw gets a sheet of W by H for every picture */
  cards(n: number, W: number, H: number, pics: number, draw: (g: CanvasRenderingContext2D, i: number, W: number, H: number) => void) {
    const cols = Math.ceil(Math.sqrt(pics)), rows = Math.ceil(pics / cols), cv = document.createElement("canvas"), g = cv.getContext("2d")!; cv.width = cols * W; cv.height = rows * H; const tex = new CanvasTexture(cv); tex.colorSpace = NoColorSpace; tex.anisotropy = 8;
    const paint = (i: number) => { g.save(); g.translate((i % cols) * W, Math.floor(i / cols) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip(); draw(g, i, W, H); g.restore(); tex.needsUpdate = true; }; for (let i = 0; i < pics; i++) paint(i);
    const cell = new InstancedBufferAttribute(new Float32Array(n).map((_, i) => i % pics), 1), geo = new BoxGeometry(1, 1, 1); geo.setAttribute("cell", cell);
    const P = this.add(geo, n, solid(this.lp, { color: new Color(1, 1, 1), uniforms: { map: { value: tex } }, vpars: "attribute float cell; varying vec2 vc;", vert: "vc = vec2(cell, abs(normal.z)); " + EVEN, pars: "uniform sampler2D map; varying vec2 vc;", frag: `if (vc.y > .5) { vec2 cr = vec2(mod(vc.x + .01, ${cols}.), ${rows - 1}. - floor((vc.x + .01) / ${cols}.)); c = pow(texture2D(map, (floor(cr) + clamp(u, .004, .996)) / vec2(${cols}., ${rows}.)).rgb, vec3(2.2)) * mix(vec3(1.), ic, .0) * max(l, vec3(.42)); } wh = 2.;` }));
    return Object.assign(P, { paint, pic: (i: number, k: number) => { if (cell.array[i] !== k) { cell.array[i] = k; cell.needsUpdate = true; } } });
  }
  /** real people, walking the way somebody walked in the motion capture studio */
  async people(n: number, size = .56): Promise<People> {
    const [k, D] = await Promise.all([kit("player"), moves(`${BASE}/data/run.bin`)]), W = D.walk, len = W.x.len as number, P = pose(), ph = new Float32Array(n).map((_, i) => i * .37), old = Array.from({ length: n }, () => V(NaN, 0, 0)), hs = Array.from({ length: n }, (_, i) => { const m = slab(this.lp, i % 3 === 1 ? this.pal[7] : i % 3 === 2 ? new Color(.7, .66, .6) : this.lp.tone.value, { who: 1 }), h = new Human(k, { skin: m, cloth: m, short: m, dark: m }); h.root.scale.setScalar(size); h.root.traverse((o) => (o.frustumCulled = false)); this.group.add(h.root); this.cast.push(...Object.values(h.meshes)); return h; }); const seen = new Uint8Array(n);
    this.late.push(() => hs.forEach((h, i) => { h.root.visible = !!seen[i]; seen[i] = 0; }));
    return { walk: (i, x, z, ry, go = 1, y = 0) => { const h = hs[i], o = old[i], v = Number.isNaN(o.x) ? 0 : Math.hypot(x - o.x, z - o.z); if (v < .3) ph[i] += v / size / len; o.set(x, 0, z); if (go > .5) W.at(ph[i] * W.time, P); else D.idle.at(ph[i] + performance.now() / 1300, P); h.root.position.set(x, y, z); h.root.rotation.y = ry; h.play(P); for (const e of ["L", "R"] as const) h.curl(e, .5); h.root.updateMatrixWorld(true); seen[i] = 1; }, box: (i) => ["head", "handL", "handR", "footL", "footR", "toeL", "toeR"].map((j) => hs[i].joint(j)).concat(hs[i].joint("head").add(V(0, .2 * size, 0))), feet: (i) => hs[i].joint("hips").setY(this.group.position.y + .01) };
  }
  /** from a point of the model to a point of the room */
  out(x: number, y: number, z: number) { return this.group.localToWorld(V(x, y, z)).sub(V(roomX(this.group), 0, 0)); }
  mark(label: string, x: number, y: number, z: number, w = .1, h = .1, l = 0, o: Partial<Mark> = {}) { const P: Vector3[] = []; for (const a of [-.5, .5]) for (const b of [-.5, .5]) for (const c of l ? [-.5, .5] : [0]) P.push(this.out(x + a * w, y + b * h, z + c * l)); this.marks.push({ id: "k" + this.marks.length, label, pts: P, pad: 7, ...o }); }
  found(label: string, pts: Vector3[], o: Partial<Mark> = {}) { this.marks.push({ id: "k" + this.marks.length, label, pts, pad: 8, ...o }); }
  line(pts: At[], o: Partial<Stroke> = {}) { this.strokes.push({ pts: pts.map((a) => this.out(...a)), ...o }); }
  frame(f: Frame, b: number, t: number, T: number, dt: number) { this.marks = []; this.strokes = []; f(b, t, T, dt); for (const P of this.all) P.step(dt); this.late.forEach((x) => x()); this.group.updateMatrixWorld(true); }
}
/** drawing on cards */
export const PAPER = "#f1e9dc", INK = "#1d1416", SOFT = "#a3968a", FONT = '"Familjen Grotesk Variable", system-ui, sans-serif'; type G = CanvasRenderingContext2D;
export const fill = (g: G, x: number, y: number, w: number, h: number, c: string, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); g.fill(); };
export const say = (g: G, s: string, x: number, y: number, size: number, c = INK, al: CanvasTextAlign = "left", w = 600) => { g.fillStyle = c; g.font = `${w} ${size}px ${FONT}`; g.textAlign = al; g.textBaseline = "alphabetic"; g.fillText(s, x, y); };
/** lines of writing nobody has to read */
export const greek = (g: G, x: number, y: number, w: number, n: number, gap: number, h: number, c = SOFT, seed = 1) => { for (let i = 0; i < n; i++) fill(g, x, y + i * gap, w * (i === n - 1 ? .45 : .8 + .2 * Math.abs(Math.sin(i * 7.3 + seed))), h, c, h / 2); };
export const U = (T: number, a: number, d = .7) => { const k = Math.min(1, Math.max(0, (T - a) / d)); return k * k * (3 - 2 * k); };
