// The 3D scene behind the loading screen: a small neural network built in space, layer by layer, while the page loads.
// Nodes light up as a signal runs through it. When loading ends the camera flies into the network.
import { Renderer, Camera, Program, Mesh, Geometry, Transform } from "ogl";

const NODES = [16, 26, 32, 26, 10]; // nodes per layer
const GAP = 2.3; // distance between layers
const RADII = [1.5, 2.1, 2.45, 2.1, 1.2];
const SEG = 10; // segments per edge, so a pulse can run along it

const rnd = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();

const NODE_V = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec2 aInfo; // layer, random
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uP, uDpr, uPx;
varying float vAct, vVis;
void main() {
  float pr = uP * float(${NODES.length}) * 1.15;
  vVis = smoothstep(aInfo.x - 0.1, aInfo.x + 0.6, pr);
  vAct = 0.5 + 0.5 * sin(uTime * 2.4 - aInfo.x * 1.3 + aInfo.y * 6.2831);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (7.0 + 11.0 * vAct * vVis) * uDpr * (10.0 / -mv.z) * (0.3 + 0.7 * vVis);
}`;
const NODE_F = /* glsl */ `
precision highp float;
varying float vAct, vVis;
uniform vec3 uSig, uDim;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.0, d);
  vec3 col = mix(uDim, uSig, 0.35 + 0.65 * vAct);
  gl_FragColor = vec4(col, vVis * (0.25 + 0.75 * core) * (0.45 + 0.55 * vAct));
}`;

const EDGE_V = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec3 aEdge; // source layer, position along the edge, random phase
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uP;
varying float vPulse, vVis, vRing;
void main() {
  float pr = uP * float(${NODES.length}) * 1.15;
  vRing = step(aEdge.y, -5.0);
  // the edge grows from its source layer toward the next one, a ring appears with its layer
  vVis = mix(1.0 - smoothstep(0.0, 0.5, aEdge.y + aEdge.x - pr + 0.3), smoothstep(aEdge.x - 0.1, aEdge.x + 0.6, pr), vRing);
  float p = fract(uTime * 0.38 + aEdge.z);
  vPulse = exp(-pow((aEdge.y - p) * 7.0, 2.0)) * (1.0 - vRing);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const EDGE_F = /* glsl */ `
precision highp float;
varying float vPulse, vVis, vRing;
uniform vec3 uSig, uDim;
void main() {
  vec3 col = mix(uDim, uSig, max(vPulse, vRing * 0.6));
  gl_FragColor = vec4(col, vVis * mix(0.34 + 0.66 * vPulse, 0.5, vRing));
}`;

export type Loader3D = {
  state: { p: number; zoom: number };
  setColors: (dim: number[], sig: number[]) => void;
  setPointer: (x: number, y: number) => void;
  resize: () => void;
  dispose: () => void;
};

export function createLoader3D(canvas: HTMLCanvasElement, dim: number[], sig: number[]): Loader3D | null {
  let renderer: Renderer;
  try {
    renderer = new Renderer({ canvas, alpha: true, antialias: true, dpr: Math.min(devicePixelRatio || 1, 2) });
  } catch {
    return null;
  }
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);

  // nodes: each layer is a flat disc of points, spread with a golden angle so it never looks like a grid
  const pos: number[] = [];
  const info: number[] = [];
  const layers: number[][][] = [];
  NODES.forEach((n, l) => {
    const L: number[][] = [];
    for (let i = 0; i < n; i++) {
      const r = RADII[l] * Math.sqrt((i + 0.5) / n);
      const a = i * 2.39996 + l * 0.7;
      const p = [(l - (NODES.length - 1) / 2) * GAP + (rnd() - 0.5) * 0.25, Math.sin(a) * r, Math.cos(a) * r];
      L.push(p);
      pos.push(...p);
      info.push(l, rnd());
    }
    layers.push(L);
  });

  // edges: every node reaches its nearest neighbours on the next layer, plus one far one
  const ep: number[] = [];
  const ee: number[] = [];
  for (let l = 0; l < NODES.length - 1; l++)
    for (const a of layers[l]) {
      const near = layers[l + 1]
        .map((b) => ({ b, d: Math.hypot(b[1] - a[1], b[2] - a[2]) }))
        .sort((x, y) => x.d - y.d)
        .slice(0, 3)
        .map((x) => x.b);
      for (const b of near) {
        const ph = rnd();
        for (let s = 0; s < SEG; s++) {
          const t0 = s / SEG, t1 = (s + 1) / SEG;
          for (const t of [t0, t1]) {
            ep.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
            ee.push(l, t, ph);
          }
        }
      }
    }

  // a faint ring around every layer, so the layers read as discs in space
  NODES.forEach((_, l) => {
    const R = RADII[l] + 0.35;
    const x = (l - (NODES.length - 1) / 2) * GAP;
    for (let i = 0; i < 72; i++) {
      for (const k of [i, i + 1]) {
        const a = (k / 72) * Math.PI * 2;
        ep.push(x, Math.sin(a) * R, Math.cos(a) * R);
        ee.push(l, -9, 0.5);
      }
    }
  });

  const uni = { uTime: { value: 0 }, uP: { value: 0 }, uDpr: { value: renderer.dpr }, uPx: { value: 1 }, uSig: { value: sig }, uDim: { value: dim } };
  const blend = { blendFunc: { src: gl.SRC_ALPHA, dst: gl.ONE } };
  const nodes = new Mesh(gl, {
    mode: gl.POINTS,
    geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(pos) }, aInfo: { size: 2, data: new Float32Array(info) } }),
    program: new Program(gl, { vertex: NODE_V, fragment: NODE_F, uniforms: uni, transparent: true, depthTest: false, depthWrite: false, ...blend }),
  });
  const edges = new Mesh(gl, {
    mode: gl.LINES,
    geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(ep) }, aEdge: { size: 3, data: new Float32Array(ee) } }),
    program: new Program(gl, { vertex: EDGE_V, fragment: EDGE_F, uniforms: uni, transparent: true, depthTest: false, depthWrite: false, ...blend }),
  });

  const camera = new Camera(gl, { fov: 38, near: 0.1, far: 60 });
  const root = new Transform();
  nodes.setParent(root);
  edges.setParent(root);

  const state = { p: 0, zoom: 0 };
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let raf = 0;
  let alive = true;
  let camZ = 11;

  const resize = () => {
    const w = innerWidth, h = innerHeight; // the loader covers the whole window
    renderer.setSize(w, h);
    camera.perspective({ aspect: w / h });
    // wide screens use the default distance, tall ones move back so the whole network still fits
    camZ = Math.max(10, (6.2 / Math.tan((38 * Math.PI) / 360) / (w / h)) * 1.02);
  };
  resize();

  const t0 = performance.now();
  const frame = () => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000;
    ptr.x += (ptr.tx - ptr.x) * 0.05;
    ptr.y += (ptr.ty - ptr.y) * 0.05;
    uni.uTime.value = t;
    uni.uP.value = state.p;
    root.rotation.y = -1.1 + Math.sin(t * 0.3) * 0.3 + t * 0.07 + ptr.x * 0.4 + state.zoom * 0.5;
    root.rotation.x = 0.2 + ptr.y * 0.15;
    // the closing move: the camera flies through the network
    const z = camZ + (1.2 - camZ) * (state.zoom * state.zoom);
    camera.position.set(0, 0, z);
    camera.lookAt([0, 0, 0]);
    renderer.render({ scene: root, camera });
  };
  frame();

  return {
    state,
    setColors: (d, s) => {
      uni.uDim.value = d;
      uni.uSig.value = s;
    },
    setPointer: (x, y) => {
      ptr.tx = x;
      ptr.ty = y;
    },
    resize,
    dispose: () => {
      alive = false;
      cancelAnimationFrame(raf);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
