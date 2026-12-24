import { BufferAttribute, BufferGeometry, NoColorSpace, RepeatWrapping, Texture, TextureLoader, Vector3 } from "three";
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const damp = (a: number, b: number, l: number, dt: number) => lerp(a, b, 1 - Math.exp(-l * dt));
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export type Pointer = { x: number; y: number; on: boolean; down: boolean };
/** something a model found: a few points in the world and what it is called */
export type Mark = { id: string; label: string; pts: Vector3[]; pad?: number; dim?: boolean; lit?: boolean; low?: boolean };
/** a line the detector draws: a skeleton, a trail. ink: in the colour of the room, otherwise light. pro: only in the machine view. fade: the start is old */
export type Stroke = { pts: Vector3[]; w?: number; ink?: boolean; pro?: boolean; fade?: boolean; dots?: boolean; dash?: boolean; text?: string };
/** something that stands still and can be found with the pointer: name, and two corners */
export type Thing = [string, number, number, number, number, number, number];
/** files are stored gzipped. Some servers unpack them on the way, so look at the first bytes before unpacking */
export async function bytes(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2);
  return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
}
export type Head = { n: number; i: number; scale: number; parts?: number[][]; range?: number; w?: number; h?: number; sun?: number[] | null; sunk?: number[] | null; sunc?: number[] | null };
/** geometry written by tools/blender/bake.py and tools/figures/pack.py */
export async function geometry(name: string, room = false): Promise<{ head: Head; geo: BufferGeometry }> {
  const b = await bytes(`${BASE}/g/${name}.bin.gz`), l = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))) as Head, n = head.n; let p = 4 + l; const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Int16Array(b, p, n * 3), 3)); p += n * 6 + ((4 - ((n * 6) % 4)) % 4);
  geo.setAttribute("nk", new BufferAttribute(new Int8Array(b, p, n * 4), 4)); p += n * 4;
  if (room) { geo.setAttribute("uv", new BufferAttribute(new Uint16Array(b, p, n * 2), 2, true)); p += n * 4; geo.setAttribute("tint", new BufferAttribute(new Uint8Array(b, p, n * 4), 4, true)); p += n * 4; }
  geo.setIndex(new BufferAttribute(room && n < 65536 ? new Uint16Array(b, p, head.i) : new Uint32Array(b, p, head.i), 1)); return { head, geo };
}
const tl = new TextureLoader();
/** raw numbers, no colour conversion: the shaders do that themselves */
export async function picture(name: string, repeat = false): Promise<Texture> { const t = await tl.loadAsync(`${BASE}/${name}`); t.colorSpace = NoColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = repeat ? 8 : 2; return t; }
