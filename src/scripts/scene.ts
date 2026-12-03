// The one 3D scene on the page: my photo as a grid of dots that react to the mouse,
// which turns into a terrain and then a cluster map as you scroll. One draw call, no post-processing,
// because the old version of this site lagged on it.
import { Renderer, Geometry, Program, Mesh, Transform } from "ogl";

const FOV = 35;
const CAM = 4; // camera distance
const FOCAL = 1 / Math.tan((FOV * Math.PI) / 360);
const TRAIL = 16; // how many recent cursor spots can push the dots at once

const vertex = /* glsl */ `
precision highp float;
attribute vec3 position;   // portrait target
attribute vec3 p1;         // terrain target
attribute vec3 p2;         // cluster target
attribute vec4 aMisc;      // x random, y/z/w brightness per target
attribute float aCell;     // size of this pixel in scene units (portrait target)
attribute float aEdge;     // 1 on the outline of the cut-out, 0 inside
attribute vec3 aCol;       // the photo colour of this pixel
uniform float uTime, uState, uIntro, uAspect, uScan, uVel, uSize, uDpr, uAlpha;
uniform float uScale, uRotX, uRotY, uCam, uFocal, uPx, uFill;
uniform vec2 uOffset, uPointer;
uniform vec3 uTrail[${TRAIL}]; // recent cursor spots: x, y in screen space, z = strength left
uniform vec3 uWave;            // last click: x, y, seconds since (negative = none)
varying float vTone, vLime, vA, vRound, vPhoto, vSheen, vHalf, vSprite;
varying vec3 vCol;

float ease(float t) { return t * t * (3.0 - 2.0 * t); }

void main() {
  float r = aMisc.x;
  float f = clamp(uState, 0.0, 2.0);
  // each point leaves a little earlier or later than its neighbours, so the morph flows
  float k0 = ease(clamp((f - r * 0.35) / 0.65, 0.0, 1.0));
  float k1 = ease(clamp((f - 1.0 - r * 0.35) / 0.65, 0.0, 1.0));
  vec3 pos = mix(mix(position, p1, k0), p2, k1);
  float tone = mix(mix(aMisc.y, aMisc.z, k0), aMisc.w, k1);
  float rest = 1.0 - k0;

  // slow breathing so the cloud is never frozen
  pos.z += sin(uTime * 0.9 + r * 6.2831) * 0.012 * k0;
  pos.x += cos(uTime * 0.7 + r * 12.0) * 0.006 * k0;

  // the first assemble, after the loader
  float it = ease(clamp((uIntro - r * 0.5) / 0.5, 0.0, 1.0));
  vec3 scatter = vec3(fract(r * 57.31) - 0.5, fract(r * 91.7) - 0.5, fract(r * 13.1)) * vec3(5.0, 4.0, 5.0);
  pos = mix(pos + scatter, pos, it);

  // scrolling fast smears the points vertically, like motion blur
  pos.y += uVel * (r - 0.5) * 0.35;

  // a radar line sweeps the terrain
  float scanZ = mix(-3.2, 1.8, uScan);
  float radar = exp(-pow((pos.z - scanZ) / 0.14, 2.0)) * k0 * (1.0 - k1);
  vLime = max(radar, step(0.9975, r) * 0.9 * k0);

  // a soft light band crosses the portrait every few seconds
  float sweep = mix(-1.5, 1.5, fract(uTime / 7.0));
  vSheen = exp(-pow((position.x * 0.8 + position.y * 0.6 - sweep) / 0.17, 2.0)) * rest * it;

  // same transform as the JS projection used for the tracking box
  pos *= uScale;
  float cy = cos(uRotY), sy = sin(uRotY);
  float x1 = pos.x * cy + pos.z * sy;
  float z1 = -pos.x * sy + pos.z * cy;
  float cx = cos(uRotX), sx = sin(uRotX);
  float y1 = pos.y * cx - z1 * sx;
  float z2 = pos.y * sx + z1 * cx;
  x1 += uOffset.x;
  y1 += uOffset.y;

  float w = uCam - z2;
  vec2 ndc = vec2(x1 / uAspect, y1) * uFocal / w;

  // the cursor scatters the portrait: dots near it fly off in their own direction and swirl, then settle back as the trail fades
  vec2 sc = vec2(0.0);
  float lift = 0.0;
  float rr = fract(r * 37.7);
  for (int i = 0; i < ${TRAIL}; i++) {
    vec3 tr = uTrail[i];
    vec2 dv = ndc - tr.xy;
    dv.x *= uAspect;
    float dd = length(dv);
    float fall = exp(-dd * dd * 34.0) * tr.z;
    vec2 dir = dv / (dd + 1e-4);
    vec2 perp = vec2(-dir.y, dir.x);
    sc += (dir * (0.35 + rr * 1.15) + perp * (rr - 0.5) * 1.6) * fall * 0.2;
    lift += fall;
  }
  // a click sends a ring through the portrait
  if (uWave.z >= 0.0) {
    vec2 dw = ndc - uWave.xy;
    dw.x *= uAspect;
    float dl = length(dw);
    float ring = exp(-pow((dl - uWave.z * 1.15) / 0.1, 2.0)) * exp(-uWave.z * 1.5);
    sc += (dw / (dl + 1e-4)) * ring * (0.1 + rr * 0.1);
    lift += ring;
  }
  sc = sc * min(1.0, 0.34 / (length(sc) + 1e-5));
  sc.x /= uAspect;
  // a few dots on the outline drift off now and then, like dust
  float ph = fract(uTime * 0.09 + r * 13.0);
  float dust = step(0.7, fract(r * 91.3)) * aEdge * smoothstep(0.0, 0.25, ph) * (1.0 - smoothstep(0.25, 0.9, ph));
  ndc += (sc + vec2((rr - 0.5) * 0.05 / uAspect, 0.07) * dust) * rest;
  lift = clamp(lift + dust, 0.0, 1.0) * rest;

  // on the terrain and clusters the cursor only nudges the points
  vec2 d = ndc - uPointer;
  d.x *= uAspect;
  float dist = length(d);
  float push = 0.07 * k0 * (1.0 - clamp(f, 0.0, 1.0) * 0.5);
  ndc += normalize(d + 1e-5) * exp(-dist * dist * 10.0) * push;

  gl_Position = vec4(ndc, 0.0, 1.0);
  // the portrait is a grid of rounded squares, the other two states are round dots
  // the cell is measured in real pixels and the sprite gets two extra, so the edges can be smoothed
  float cellPx = aCell * uScale * uFocal / w * 0.5 * uPx * uFill;
  float tile = cellPx + 2.0;
  float dot = uSize * uDpr * (uCam / w) * (0.75 + r * 0.5) * (1.0 + vLime * 1.1);
  float sprite = mix(tile, dot, k0);
  gl_PointSize = sprite;
  vSprite = sprite;
  vHalf = cellPx * 0.5 * 0.86 * (1.0 - 0.35 * lift);
  vTone = tone;
  vRound = k0;
  vPhoto = rest;
  vCol = aCol;
  vA = uAlpha * mix(1.0, 0.62 + 0.38 * tone, k0) * it * (1.0 - 0.5 * lift);
}
`;

const fragment = /* glsl */ `
precision highp float;
varying float vTone, vLime, vA, vRound, vPhoto, vSheen, vHalf, vSprite;
varying vec3 vCol;
uniform vec3 uBone, uSig;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  // rounded square, measured in pixels so the edge is one pixel soft at any size
  vec2 p = abs(c) * vSprite;
  float rad = vHalf * 0.42;
  vec2 q = p - vec2(vHalf - rad);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float squareA = clamp(0.5 - sd, 0.0, 1.0);
  float roundA = 1.0 - smoothstep(0.18, 0.5, length(c));
  float a = mix(squareA, roundA, vRound);
  if (a < 0.004) discard;
  vec3 photo = vCol + uSig * 0.08 * (1.0 - dot(vCol, vec3(0.33)));
  photo += (uSig * 0.45 + 0.55) * vSheen * 0.2;
  vec3 base = mix(uBone * vTone, photo, vPhoto);
  vec3 col = mix(base, uSig, clamp(vLime, 0.0, 1.0));
  gl_FragColor = vec4(col, a * vA);
}
`;

// what the cloud looks like in each state: scale, offset, tilt, opacity
// ox is a fraction of the half width of the view, so the portrait sits in the right column at any aspect
const KEYS = [
  { s: 1.55, ox: 0.4, oy: -0.5, rx: 0.0, a: 1.0 },
  { s: 1.1, ox: 0.0, oy: -0.05, rx: 0.5, a: 0.9 },
  { s: 1.0, ox: 0.3, oy: 0.0, rx: 0.12, a: 0.6 },
];

// the head of the portrait in scene units, used to place the tracking box
const HEAD = { x: -0.031, y: 0.512, z: 0, hw: 0.215, hh: 0.275 };

const rnd = Math.random;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());

export interface Scene {
  state: { v: number };
  intro: { v: number };
  setPointer(x: number, y: number): void;
  burst(x: number, y: number): void;
  setVelocity(v: number): void;
  setCovered(b: boolean): void;
  resize(): void;
  frame(t: number): void;
  head(): { x: number; y: number; w: number; h: number };
  setColors(bone: number[], sig: number[]): void;
}

export async function createScene(canvas: HTMLCanvasElement, base: string): Promise<Scene | null> {
  const small = innerWidth < 768 || ((navigator as any).deviceMemory ?? 8) <= 4;
  const renderer = new Renderer({ canvas, alpha: true, antialias: false, depth: false, powerPreference: "high-performance", dpr: Math.min(devicePixelRatio, 1.5) });
  const gl = renderer.gl;
  if (!gl) return null;

  // a software renderer would make this scene crawl, so it gets the still photo instead
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (/swiftshader|llvmpipe|software/i.test(name) && !location.search.includes("gl=1")) return null;

  const img = new Image();
  img.src = `${base}me.webp`;
  await img.decode();

  // 1. read my cut-out at full size. The head gets a finer grid than the body, so the face stays readable
  // the cells have to be big enough to see as separate pixels on screen, about 3 to 5 px
  const SB = small ? 12 : 8; // body pixel size in source pixels
  const SH = small ? 8 : 6; // head pixel size
  const IW = 768, IH = 1024;
  const cv = document.createElement("canvas");
  cv.width = IW;
  cv.height = IH;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, IW, IH);
  const px = ctx.getImageData(0, 0, IW, IH).data;
  // the head box, aligned to the body grid so the two grids tile without gaps
  const HB = { x0: 240, x1: 480, y0: 96, y1: 408 }; // 6, 8, 8 and 12 all divide these edges

  type Cell = { x: number; y: number; s: number; r: number; g: number; b: number; l: number; z: number; head: boolean };
  const cells: Cell[] = [];
  const grid = (x0: number, y0: number, x1: number, y1: number, st: number, head: boolean, skipHead: boolean) => {
    const gw = Math.floor((x1 - x0) / st), gh = Math.floor((y1 - y0) / st);
    const L = new Float32Array(gw * gh);
    const C: (Cell | null)[] = new Array(gw * gh).fill(null);
    for (let gy = 0; gy < gh; gy++)
      for (let gx = 0; gx < gw; gx++) {
        const sx = x0 + gx * st, sy = y0 + gy * st;
        if (skipHead && sx >= HB.x0 && sx < HB.x1 && sy >= HB.y0 && sy < HB.y1) continue;
        let r = 0, g = 0, b = 0, a = 0;
        for (let j = 0; j < st; j++)
          for (let i = 0; i < st; i++) {
            const o = ((sy + j) * IW + sx + i) * 4;
            const al = px[o + 3] / 255;
            r += px[o] * al; g += px[o + 1] * al; b += px[o + 2] * al; a += al;
          }
        if (a < st * st * 0.55) continue;
        r /= a * 255; g /= a * 255; b /= a * 255;
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        L[gy * gw + gx] = l;
        C[gy * gw + gx] = { x: sx + st / 2, y: sy + st / 2, s: st, r, g, b, l, z: 0, head };
      }
    // unsharp mask, so eyes, brows, nose and lips stand out from the skin
    const amt = head ? 0.45 : 0.4;
    const rad = head ? 2 : 2;
    const out: Cell[] = [];
    for (let gy = 0; gy < gh; gy++)
      for (let gx = 0; gx < gw; gx++) {
        const c = C[gy * gw + gx];
        if (!c) continue;
        let sum = 0, n = 0;
        for (let j = -rad; j <= rad; j++)
          for (let i = -rad; i <= rad; i++) {
            const xx = gx + i, yy = gy + j;
            if (xx < 0 || yy < 0 || xx >= gw || yy >= gh || !C[yy * gw + xx]) continue;
            sum += L[yy * gw + xx];
            n++;
          }
        const blur = sum / n;
        c.z = blur; // a smooth brightness, used for depth so neighbouring pixels never tear apart when the head turns
        const nl = Math.min(1, Math.max(0, c.l + (c.l - blur) * amt));
        const k = c.l > 0.001 ? nl / c.l : 1;
        c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k);
        c.l = nl;
        out.push(c);
      }
    cells.push(...out);
  };
  grid(0, 0, IW, IH, SB, false, true);
  grid(HB.x0, HB.y0, HB.x1, HB.y1, SH, true, false);

  // 2. distance to the edge on a coarse grid, used to find the outline dots that drift off as dust
  const DS = 4, DW = IW / DS, DH = IH / DS;
  const dist = new Float32Array(DW * DH);
  for (let y = 0; y < DH; y++)
    for (let x = 0; x < DW; x++) {
      const o = ((y * DS + DS / 2) * IW + x * DS + DS / 2) * 4;
      dist[y * DW + x] = px[o + 3] > 140 ? 1e4 : 0;
    }
  for (let y = 0; y < DH; y++)
    for (let x = 0; x < DW; x++) {
      const i = y * DW + x;
      if (!dist[i]) continue;
      if (x > 0) dist[i] = Math.min(dist[i], dist[i - 1] + 1);
      if (y > 0) {
        dist[i] = Math.min(dist[i], dist[i - DW] + 1);
        if (x > 0) dist[i] = Math.min(dist[i], dist[i - DW - 1] + 1.4);
        if (x < DW - 1) dist[i] = Math.min(dist[i], dist[i - DW + 1] + 1.4);
      }
    }
  for (let y = DH - 1; y >= 0; y--)
    for (let x = DW - 1; x >= 0; x--) {
      const i = y * DW + x;
      if (!dist[i]) continue;
      if (x < DW - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1);
      if (y < DH - 1) {
        dist[i] = Math.min(dist[i], dist[i + DW] + 1);
        if (x < DW - 1) dist[i] = Math.min(dist[i], dist[i + DW + 1] + 1.4);
        if (x > 0) dist[i] = Math.min(dist[i], dist[i + DW - 1] + 1.4);
      }
    }

  // 3. one point per cell, shuffled so any prefix of the list is an even sample
  const idx: number[] = cells.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const N = idx.length;
  const P0 = new Float32Array(N * 3);
  const P1 = new Float32Array(N * 3);
  const P2 = new Float32Array(N * 3);
  const MISC = new Float32Array(N * 4);
  const CELL = new Float32Array(N);
  const COL = new Float32Array(N * 3);
  const EDGE = new Float32Array(N);

  // terrain cells, jittered grid in random order
  const cols = Math.ceil(Math.sqrt(N * 2.2));
  const rows = Math.ceil(N / cols);
  const cell = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [cell[i], cell[j]] = [cell[j], cell[i]];
  }
  // cluster centres on a ring
  const CL = 7;
  const centres = Array.from({ length: CL }, (_, c) => {
    const a = (c / CL) * Math.PI * 2 + 0.4;
    return [Math.cos(a) * 1.35, (rnd() - 0.5) * 0.9, Math.sin(a) * 1.35];
  });

  for (let n = 0; n < N; n++) {
    const cl = cells[idx[n]];
    const luma = cl.l;
    // bilinear lookup, so the depth changes smoothly and the pixels never step apart when the head turns
    const fx0 = Math.min(DW - 1.001, Math.max(0, cl.x / DS - 0.5)), fy0 = Math.min(DH - 1.001, Math.max(0, cl.y / DS - 0.5));
    const ix = Math.floor(fx0), iy = Math.floor(fy0), tx0 = fx0 - ix, ty0 = fy0 - iy;
    const dv = (dist[iy * DW + ix] * (1 - tx0) + dist[iy * DW + ix + 1] * tx0) * (1 - ty0) + (dist[(iy + 1) * DW + ix] * (1 - tx0) + dist[(iy + 1) * DW + ix + 1] * tx0) * ty0;
    EDGE[n] = clamp01(1 - (dv - 1) / 5);

    // portrait, snapped to the pixel grid. It stays flat on purpose, any depth bends the face and I want it to look like me
    P0[n * 3] = (cl.x / IW - 0.5) * 1.5;
    P0[n * 3 + 1] = (0.5 - cl.y / IH) * 2;
    P0[n * 3 + 2] = 0;
    CELL[n] = (cl.s / IW) * 1.5;
    // a small lift keeps the dark jacket from vanishing into the page
    const lift = (v: number) => Math.min(1, Math.pow(v, 0.85) * 1.04 + 0.02);
    COL[n * 3] = lift(cl.r);
    COL[n * 3 + 1] = lift(cl.g);
    COL[n * 3 + 2] = lift(cl.b);
    const t0 = 0.34 + 0.66 * Math.pow(luma, 0.62);

    // terrain
    const c = cell[n];
    const tx = ((c % cols) + rnd()) / cols - 0.5;
    const tz = (Math.floor(c / cols) + rnd()) / rows;
    const wx = tx * 7.6;
    const wz = 1.8 - tz * 5.2;
    const h = 0.22 * Math.sin(wx * 1.3 + wz * 0.7) + 0.14 * Math.sin(wx * 2.9 - wz * 1.7) + 0.08 * Math.sin(wz * 3.3 + wx * 0.4) + 0.3 * Math.exp(-((wx + 1.4) ** 2) / 1.6);
    P1[n * 3] = wx;
    P1[n * 3 + 1] = -1.0 + h;
    P1[n * 3 + 2] = wz;
    const t1 = (0.4 + 0.6 * clamp01((h + 0.35) / 0.9)) * (0.55 + 0.45 * (1 - tz));

    // clusters, plus a faint halo of stray points
    let t2 = 0.85;
    if (rnd() < 0.14) {
      const v = [gauss(), gauss(), gauss()];
      const m = Math.hypot(v[0], v[1], v[2]) || 1;
      const rad = 2.3 * Math.cbrt(rnd());
      P2[n * 3] = (v[0] / m) * rad;
      P2[n * 3 + 1] = (v[1] / m) * rad;
      P2[n * 3 + 2] = (v[2] / m) * rad;
      t2 = 0.3;
    } else {
      const k = Math.floor(rnd() * CL);
      const s = 0.2 + (k % 3) * 0.05;
      P2[n * 3] = centres[k][0] + gauss() * s;
      P2[n * 3 + 1] = centres[k][1] + gauss() * s;
      P2[n * 3 + 2] = centres[k][2] + gauss() * s;
      t2 = 0.55 + (k / CL) * 0.45;
    }

    MISC[n * 4] = rnd();
    MISC[n * 4 + 1] = t0;
    MISC[n * 4 + 2] = t1;
    MISC[n * 4 + 3] = t2;
  }

  const geometry = new Geometry(gl, {
    position: { size: 3, data: P0 },
    p1: { size: 3, data: P1 },
    p2: { size: 3, data: P2 },
    aMisc: { size: 4, data: MISC },
    aCell: { size: 1, data: CELL },
    aEdge: { size: 1, data: EDGE },
    aCol: { size: 3, data: COL },
  });

  // uTrail is a plain array because ogl does not read typed arrays for uniform arrays
  const u = {
    uTime: { value: 0 }, uState: { value: 0 }, uIntro: { value: 0 }, uAspect: { value: 1 }, uScan: { value: 0 },
    uVel: { value: 0 }, uSize: { value: 1.9 }, uDpr: { value: 1 }, uAlpha: { value: 1 },
    uPx: { value: 900 }, uFill: { value: 1 }, uScale: { value: 1 }, uRotX: { value: 0 }, uRotY: { value: 0 }, uCam: { value: CAM }, uFocal: { value: FOCAL },
    uOffset: { value: [0, 0] }, uPointer: { value: [9, 9] }, uTrail: { value: new Array<number>(TRAIL * 3).fill(0) }, uWave: { value: [0, 0, -1] },
    uBone: { value: [0.92, 0.91, 0.87] }, uSig: { value: [0.784, 1.0, 0.18] },
  };
  const program = new Program(gl, { vertex, fragment, uniforms: u, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new Mesh(gl, { mode: gl.POINTS, geometry, program });

  const root = new Transform();
  mesh.setParent(root);

  const state = { v: 0 };
  const intro = { v: 0 };
  const ptr = { tx: 0, ty: 0, x: 0, y: 0, active: false };
  // the last few cursor spots, each with the time it was dropped and how hard it pushes
  const trail = u.uTrail.value;
  const trailT = new Float32Array(TRAIL).fill(-99);
  const trailS = new Float32Array(TRAIL);
  let head = 0;
  let lastX = 9, lastY = 9, lastDrop = 0;
  let waveT0 = -99;
  let now = 0;
  let vel = 0;
  let covered = false;
  let aspect = 1;

  // quality ladder, used only if frames run long
  const tiers = [
    { dpr: Math.min(devicePixelRatio, 1.5), draw: 1 },
    { dpr: Math.min(devicePixelRatio, 1.25), draw: 1 },
    { dpr: 1, draw: 0.75 },
    { dpr: 1, draw: 0.5 },
  ];
  let tier = 0;
  const pinned = location.search.includes("gl=1"); // my own screenshots run on a software renderer, keep full quality there
  let ema = 16;
  let frames = 0;
  let last = 0;

  const applyTier = () => {
    renderer.dpr = tiers[tier].dpr;
    geometry.setDrawRange(0, Math.floor(N * tiers[tier].draw));
    u.uFill.value = 1 / Math.sqrt(tiers[tier].draw);
    resize();
  };

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    aspect = innerWidth / innerHeight;
    u.uAspect.value = aspect;
    u.uDpr.value = renderer.dpr;
    u.uPx.value = innerHeight * renderer.dpr;
    u.uSize.value = Math.min(1.5, Math.max(0.8, innerHeight / 900)) * 1.9;
  }

  // keyframe blend for the three states, with a fit factor for narrow screens
  const cur = { s: 1, ox: 0, oy: 0, rx: 0, a: 1 };
  function pose() {
    const f = Math.min(1.999, Math.max(0, state.v));
    const i = Math.floor(f);
    const t = f - i;
    const A = KEYS[i], B = KEYS[i + 1];
    const mix = (a: number, b: number) => a + (b - a) * t;
    const fit = Math.min(1, (aspect * (1 / FOCAL) * CAM * 0.94) / (0.78 * KEYS[0].s));
    // below a wide layout the text runs full width, so the portrait centres and fades behind it
    const narrow = aspect < 1.25 ? 1 : 0;
    const halfW = (aspect * CAM) / FOCAL;
    cur.s = mix(A.s, B.s) * (i === 0 && t < 1 ? mix(fit, 1) : 1);
    cur.ox = mix(A.ox, B.ox) * halfW * (i === 0 ? 1 - narrow : 1);
    cur.oy = mix(A.oy, B.oy);
    cur.rx = mix(A.rx, B.rx);
    cur.a = mix(A.a, B.a) * (i === 0 ? 1 - 0.55 * narrow * (1 - t) : 1);
  }

  function project(px_: number, py: number, pz: number) {
    let x = px_ * cur.s, y = py * cur.s, z = pz * cur.s;
    const ry = u.uRotY.value, rx = u.uRotX.value;
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
    const w = CAM - z2;
    const nx = ((x1 + cur.ox) / aspect) * FOCAL / w;
    const ny = ((y1 + cur.oy) * FOCAL) / w;
    return { x: (nx * 0.5 + 0.5) * innerWidth, y: (1 - (ny * 0.5 + 0.5)) * innerHeight };
  }

  resize();
  applyTier();

  return {
    state,
    intro,
    setPointer(x, y) {
      ptr.tx = x;
      ptr.ty = y;
      ptr.active = true;
    },
    burst(x, y) {
      u.uWave.value = [x, y, 0];
      waveT0 = now;
    },
    setVelocity(v) {
      vel = v;
    },
    setCovered(b) {
      covered = b;
    },
    resize,
    setColors(bone, sig) {
      u.uBone.value = bone;
      u.uSig.value = sig;
    },
    head() {
      const a = project(HEAD.x - HEAD.hw, HEAD.y + HEAD.hh, HEAD.z);
      const b = project(HEAD.x + HEAD.hw, HEAD.y - HEAD.hh, HEAD.z);
      return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
    },
    frame(t) {
      // frame time check, a slow run drops one quality tier
      const dt = last ? (t - last) * 1000 : 16;
      last = t;
      if (dt < 120) ema += (dt - ema) * 0.05;
      if (!pinned && ++frames % 90 === 0 && ema > 25 && tier < tiers.length - 1) {
        tier++;
        applyTier();
      }
      if (covered) return;

      now = t;
      // drop a spot when the cursor has moved, and every so often while it rests, so holding still keeps a gap open
      if (ptr.active && (Math.hypot((ptr.tx - lastX) * aspect, ptr.ty - lastY) > 0.025 || t - lastDrop > 0.12)) {
        const moved = Math.hypot((ptr.tx - lastX) * aspect, ptr.ty - lastY);
        head = (head + 1) % TRAIL;
        trail[head * 3] = ptr.tx;
        trail[head * 3 + 1] = ptr.ty;
        trailT[head] = t;
        trailS[head] = moved > 0.025 ? 0.5 + Math.min(0.5, moved * 4) : 0.3;
        lastX = ptr.tx;
        lastY = ptr.ty;
        lastDrop = t;
      }
      for (let i = 0; i < TRAIL; i++) {
        const age = t - trailT[i];
        // fades out with a small wobble, so the dots settle back like they are on springs
        trail[i * 3 + 2] = age > 3 ? 0 : trailS[i] * Math.exp(-age * 1.8) * (0.9 + 0.1 * Math.cos(age * 9));
      }
      const wa = t - waveT0;
      u.uWave.value = wa < 2.2 ? [u.uWave.value[0], u.uWave.value[1], wa] : [0, 0, -1];
      ptr.x += (ptr.tx - ptr.x) * 0.07;
      ptr.y += (ptr.ty - ptr.y) * 0.07;
      pose();
      const spin = Math.max(0, state.v - 1.2) * 0.1;
      u.uTime.value = t;
      u.uState.value = state.v;
      u.uIntro.value = intro.v;
      u.uScan.value = (t % 6) / 6;
      u.uVel.value += (vel - u.uVel.value) * 0.12;
      u.uScale.value = cur.s;
      u.uOffset.value = [cur.ox, cur.oy];
      // the portrait never turns, only the terrain and the clusters get a little parallax
      const turn = Math.min(1, state.v / 0.6);
      u.uRotX.value = cur.rx - ptr.y * 0.07 * turn;
      u.uRotY.value = (ptr.x * 0.14 + Math.sin(t * 0.2) * 0.05 + t * spin) * turn;
      u.uAlpha.value = cur.a;
      u.uPointer.value = ptr.active ? [ptr.x, ptr.y] : [9, 9];
      renderer.render({ scene: root });
    },
  };
}
