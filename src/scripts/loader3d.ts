// The 3D scene behind the loading screen: a small neural network that builds itself layer by layer while the page loads.
// It runs a real forward pass with random weights, so the signal that spreads through it is a real calculation.
// Hovering a neuron lights its connections and fires a signal downstream, a click sends in a new input.
import { Renderer, Camera, Program, Mesh, Geometry, Transform, Vec3 } from "ogl";

const COUNTS = [16, 26, 32, 26, 10]; // neurons per layer, the first is a 4x4 pixel grid and the last is the output column
const RADII = [0, 2.1, 2.45, 2.1, 0];
const GAP = 2.3; // distance between layers
const SEG = 10; // segments per connection, so a pulse can run along it
const DT = 0.3; // seconds the signal needs to cross one layer
const FDT = 0.26; // the same for a signal fired by hovering
const LAYERS = COUNTS.length;
const CYCLE = 3.4; // seconds between two forward passes

const rnd = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();

const NODE_V = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec2 aInfo;  // layer, random
attribute float aAct;  // activation in the current forward pass
attribute vec2 aState; // x: reach of the hovered signal, y: 1 on the hovered neuron, less on its neighbours
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uP, uDpr, uCycle, uFireT0, uOrigin, uCamZ, uBoost;
varying float vLit, vVis, vHot, vFog;
void main() {
  float pr = uP * ${LAYERS}.0 * 1.15;
  vVis = smoothstep(aInfo.x - 0.1, aInfo.x + 0.6, pr);
  // the forward pass reaches each layer a moment after the one before, the output layer holds its glow longer
  float age = uTime - uCycle - aInfo.x * ${DT.toFixed(2)};
  float pass = aAct * smoothstep(0.0, 0.12, age) * exp(-max(age, 0.0) * mix(1.4, 0.55, step(3.5, aInfo.x)));
  float fa = uTime - uFireT0 - (aInfo.x - uOrigin) * ${FDT.toFixed(2)};
  float fire = aState.x * smoothstep(0.0, 0.1, fa) * exp(-max(fa, 0.0) * 1.5);
  float idle = 0.3 + 0.1 * sin(uTime * 1.3 + aInfo.y * 6.2831);
  vLit = min(1.4, max(pass, fire) + idle + uBoost * 0.9);
  vHot = aState.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vFog = clamp(1.25 - (-mv.z - uCamZ) / 9.0, 0.35, 1.0);
  gl_PointSize = (6.0 + 14.0 * vLit + 12.0 * vHot) * uDpr * (10.0 / -mv.z) * (0.3 + 0.7 * vVis);
}`;
const NODE_F = /* glsl */ `
precision highp float;
varying float vLit, vVis, vHot, vFog;
uniform vec3 uSig, uDim;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.0, d);
  float ring = smoothstep(0.5, 0.44, d) * (1.0 - smoothstep(0.42, 0.34, d)) * vHot;
  vec3 col = mix(uDim, uSig, 0.35 + 0.65 * min(vLit, 1.0));
  col = mix(col, vec3(1.0), clamp(vLit - 0.8, 0.0, 0.6) * 0.6 + vHot * 0.35);
  float a = (0.3 + 0.7 * core) * (0.5 + 0.5 * min(vLit, 1.0)) + ring * 0.85;
  gl_FragColor = vec4(col, vVis * vFog * a);
}`;

const EDGE_V = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute vec3 aEdge;  // source layer, position along the connection, strength of the weight. y below -5 marks a layer ring
attribute float aW;    // signed signal this connection carries in the current pass
attribute vec2 aState; // x: reach of the hovered signal, y: 1 when the connection touches the hovered neuron
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uP, uCycle, uFireT0, uOrigin, uCamZ, uBoost;
varying float vPulse, vVis, vRing, vSign, vBase, vFire, vHotE, vFog;
void main() {
  float pr = uP * ${LAYERS}.0 * 1.15;
  float layer = aEdge.x;
  float t = aEdge.y;
  vRing = step(t, -5.0);
  // a connection grows from its source layer toward the next, a ring appears together with its layer
  vVis = mix(1.0 - smoothstep(0.0, 0.5, t + layer - pr + 0.3), smoothstep(layer - 0.1, layer + 0.6, pr), vRing);
  float age = uTime - uCycle;
  float pulse = exp(-pow((age - (layer + t) * ${DT.toFixed(2)}) / 0.2, 2.0)) * abs(aW);
  float ringPulse = exp(-pow((age - layer * ${DT.toFixed(2)}) / 0.28, 2.0));
  vPulse = mix(pulse, ringPulse, vRing);
  vSign = step(0.0, aW);
  float fa = uTime - uFireT0 - ((layer - uOrigin) + t) * ${FDT.toFixed(2)};
  vFire = exp(-pow(fa / 0.2, 2.0)) * aState.x * (1.0 - vRing);
  vHotE = aState.y * (1.0 - vRing);
  vBase = 0.3 + 0.35 * aEdge.z;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vFog = clamp(1.25 - (-mv.z - uCamZ) / 9.0, 0.35, 1.0);
  vBase += uBoost * 0.35 * (1.0 - vRing);
}`;
const EDGE_F = /* glsl */ `
precision highp float;
varying float vPulse, vVis, vRing, vSign, vBase, vFire, vHotE, vFog;
uniform vec3 uSig, uDim;
void main() {
  // positive weights use the accent, negative ones use the same colour with its channels rotated
  vec3 neg = vec3(uSig.b, uSig.r, uSig.g);
  vec3 pc = mix(neg, uSig, vSign);
  vec3 col = mix(mix(uDim, uSig, 0.2), pc, clamp(vPulse * 1.3, 0.0, 1.0));
  col = mix(col, uSig, clamp(vFire, 0.0, 1.0));
  col = mix(col, vec3(1.0), clamp(vFire, 0.0, 1.0) * 0.5 + vHotE * 0.3);
  float a = mix(vBase + 0.85 * vPulse + 0.9 * vFire + 0.45 * vHotE, 0.28 + 0.6 * vPulse, vRing);
  gl_FragColor = vec4(col, vVis * vFog * a);
}`;

const DUST_V = /* glsl */ `
precision highp float;
attribute vec3 position;
attribute float aR;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uDpr;
varying float vA;
void main() {
  vec3 p = position + vec3(sin(uTime * 0.2 + aR * 20.0), cos(uTime * 0.17 + aR * 31.0), sin(uTime * 0.13 + aR * 9.0)) * 0.3;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (2.0 + aR * 2.5) * uDpr * (10.0 / -mv.z);
  vA = 0.14 + 0.16 * sin(uTime * 0.8 + aR * 40.0);
}`;
const DUST_F = /* glsl */ `
precision highp float;
varying float vA;
uniform vec3 uSig;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(uSig, vA * smoothstep(0.5, 0.0, d));
}`;

export type Loader3D = {
  state: { p: number; zoom: number };
  setColors: (dim: number[], sig: number[]) => void;
  setPointer: (x: number, y: number) => void;
  click: () => void;
  resize: () => void;
  dispose: () => void;
};

type Node = { l: number; x: number; y: number; z: number };
type Edge = { a: number; b: number; l: number; w: number };

export function createLoader3D(canvas: HTMLCanvasElement, dim: number[], sig: number[]): Loader3D | null {
  let renderer: Renderer;
  try {
    renderer = new Renderer({ canvas, alpha: true, antialias: true, dpr: Math.min(devicePixelRatio || 1, 2) });
  } catch {
    return null;
  }
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);

  // 1. neurons. The input layer is a 4x4 pixel grid, the output is a column of ten, the layers between are discs spread with a golden angle
  const nodes: Node[] = [];
  const layerStart: number[] = [];
  COUNTS.forEach((n, l) => {
    layerStart.push(nodes.length);
    const x = (l - (LAYERS - 1) / 2) * GAP;
    for (let i = 0; i < n; i++) {
      if (l === 0) nodes.push({ l, x, y: ((i % 4) - 1.5) * 0.78, z: (Math.floor(i / 4) - 1.5) * 0.78 });
      else if (l === LAYERS - 1) nodes.push({ l, x, y: (i - (n - 1) / 2) * 0.42, z: 0 });
      else {
        const r = RADII[l] * Math.sqrt((i + 0.5) / n);
        const a = i * 2.39996 + l * 0.7;
        nodes.push({ l, x: x + (rnd() - 0.5) * 0.25, y: Math.sin(a) * r, z: Math.cos(a) * r });
      }
    }
  });

  // 2. connections: every neuron reaches its three nearest on the next layer, and any neuron nobody reaches gets one more
  const edges: Edge[] = [];
  const weight = () => (rnd() + rnd() + rnd() - 1.5) * 1.4;
  const dist = (a: Node, b: Node) => Math.hypot(b.y - a.y, b.z - a.z);
  for (let l = 0; l < LAYERS - 1; l++) {
    const next = Array.from({ length: COUNTS[l + 1] }, (_, i) => layerStart[l + 1] + i);
    const hit = new Set<number>();
    for (let i = 0; i < COUNTS[l]; i++) {
      const a = layerStart[l] + i;
      next
        .map((b) => ({ b, d: dist(nodes[a], nodes[b]) }))
        .sort((p, q) => p.d - q.d)
        .slice(0, 3)
        .forEach(({ b }) => {
          edges.push({ a, b, l, w: weight() });
          hit.add(b);
        });
    }
    for (const b of next)
      if (!hit.has(b)) {
        let best = layerStart[l];
        for (let i = 0; i < COUNTS[l]; i++) if (dist(nodes[layerStart[l] + i], nodes[b]) < dist(nodes[best], nodes[b])) best = layerStart[l] + i;
        edges.push({ a: best, b, l, w: weight() });
      }
  }
  edges.sort((p, q) => p.l - q.l); // the hover signal is worked out layer by layer, so the order matters

  // 3. geometry. Node and connection data that changes per pass or per hover lives in dynamic buffers
  const NN = nodes.length, NE = edges.length, SV = SEG * 2;
  const nPos = new Float32Array(NN * 3), nInfo = new Float32Array(NN * 2);
  nodes.forEach((n, i) => {
    nPos.set([n.x, n.y, n.z], i * 3);
    nInfo.set([n.l, rnd()], i * 2);
  });
  const nAct = new Float32Array(NN);
  const nState = new Float32Array(NN * 2);

  const RING_SEG = 72;
  const totalV = NE * SV + LAYERS * RING_SEG * 2;
  const ePos = new Float32Array(totalV * 3), eInfo = new Float32Array(totalV * 3);
  const eW = new Float32Array(totalV), eState = new Float32Array(totalV * 2);
  edges.forEach((e, k) => {
    const a = nodes[e.a], b = nodes[e.b];
    const strength = Math.min(1, Math.abs(e.w) / 2.1);
    for (let s = 0; s < SEG; s++)
      for (let h = 0; h < 2; h++) {
        const t = (s + h) / SEG;
        const v = k * SV + s * 2 + h;
        ePos.set([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t], v * 3);
        eInfo.set([e.l, t, strength], v * 3);
      }
  });
  // a faint ring around every layer, so the layers read as discs in space
  for (let l = 0; l < LAYERS; l++) {
    const R = (l === 0 ? 1.75 : l === LAYERS - 1 ? 2.2 : RADII[l]) + 0.35;
    const x = (l - (LAYERS - 1) / 2) * GAP;
    for (let i = 0; i < RING_SEG; i++)
      for (let h = 0; h < 2; h++) {
        const v = NE * SV + (l * RING_SEG + i) * 2 + h;
        const a = ((i + h) / RING_SEG) * Math.PI * 2;
        ePos.set([x, Math.sin(a) * R, Math.cos(a) * R], v * 3);
        eInfo.set([l, -9, 0.5], v * 3);
      }
  }

  // 4. a real forward pass: random input, weights on the connections, ReLU, each layer scaled so its strongest neuron is 1
  const act = new Float32Array(NN);
  const incoming: Edge[][] = nodes.map(() => []);
  edges.forEach((e) => incoming[e.b].push(e));
  const outgoing: number[][] = nodes.map(() => []);
  edges.forEach((e, k) => outgoing[e.a].push(k));
  let uniCycle = -99;
  const startPass = (t: number) => {
    for (let i = 0; i < COUNTS[0]; i++) act[i] = rnd() < 0.42 ? 0.5 + rnd() * 0.5 : 0;
    for (let l = 1; l < LAYERS; l++) {
      let max = 1e-6;
      for (let i = 0; i < COUNTS[l]; i++) {
        const n = layerStart[l] + i;
        let s = -0.1;
        for (const e of incoming[n]) s += e.w * act[e.a];
        act[n] = Math.max(0, s);
        max = Math.max(max, act[n]);
      }
      for (let i = 0; i < COUNTS[l]; i++) {
        const n = layerStart[l] + i;
        act[n] /= max;
        if (l === LAYERS - 1) act[n] = act[n] * act[n]; // the output sharpens, one answer wins
      }
    }
    let maxSig = 1e-6;
    edges.forEach((e) => (maxSig = Math.max(maxSig, Math.abs(e.w) * act[e.a])));
    nAct.set(act);
    edges.forEach((e, k) => {
      const v = e.w * act[e.a];
      const val = Math.sign(v) * Math.pow(Math.abs(v) / maxSig, 0.6);
      for (let i = 0; i < SV; i++) eW[k * SV + i] = val;
    });
    nodeGeo.attributes.aAct.needsUpdate = true;
    edgeGeo.attributes.aW.needsUpdate = true;
    uniCycle = t;
    uni.uCycle.value = t;
  };

  // 5. the signal fired by hovering: it follows the real connections forward from the hovered neuron
  const reach = new Float32Array(NN);
  let hoverNode = -1;
  const setHover = (n: number, t: number) => {
    hoverNode = n;
    nState.fill(0);
    eState.fill(0);
    if (n >= 0) {
      const edgeReach = new Float32Array(NE);
      reach.fill(0);
      reach[n] = 1;
      edges.forEach((e, k) => {
        if (reach[e.a] > 0) {
          edgeReach[k] = reach[e.a];
          reach[e.b] = Math.max(reach[e.b], reach[e.a] * 0.9);
        }
      });
      for (let i = 0; i < NN; i++) nState[i * 2] = reach[i];
      nState[n * 2 + 1] = 1;
      edges.forEach((e, k) => {
        const touches = e.a === n || e.b === n;
        if (touches) {
          nState[(e.a === n ? e.b : e.a) * 2 + 1] = 0.45;
        }
        for (let i = 0; i < SV; i++) {
          eState[(k * SV + i) * 2] = edgeReach[k];
          eState[(k * SV + i) * 2 + 1] = touches ? 1 : 0;
        }
      });
      uni.uFireT0.value = t;
      uni.uOrigin.value = nodes[n].l;
    }
    nodeGeo.attributes.aState.needsUpdate = true;
    edgeGeo.attributes.aState.needsUpdate = true;
  };

  const dyn = { usage: gl.DYNAMIC_DRAW };
  const nodeGeo = new Geometry(gl, {
    position: { size: 3, data: nPos },
    aInfo: { size: 2, data: nInfo },
    aAct: { size: 1, data: nAct, ...dyn },
    aState: { size: 2, data: nState, ...dyn },
  });
  const edgeGeo = new Geometry(gl, {
    position: { size: 3, data: ePos },
    aEdge: { size: 3, data: eInfo },
    aW: { size: 1, data: eW, ...dyn },
    aState: { size: 2, data: eState, ...dyn },
  });
  const dustN = 150;
  const dPos = new Float32Array(dustN * 3), dR = new Float32Array(dustN);
  for (let i = 0; i < dustN; i++) {
    dPos.set([(rnd() - 0.5) * 11, (rnd() - 0.5) * 6.5, (rnd() - 0.5) * 6.5], i * 3);
    dR[i] = rnd();
  }

  const uni = {
    uTime: { value: 0 }, uP: { value: 0 }, uDpr: { value: renderer.dpr }, uSig: { value: sig }, uDim: { value: dim },
    uCycle: { value: -99 }, uFireT0: { value: -99 }, uOrigin: { value: 0 }, uCamZ: { value: 11 }, uBoost: { value: 0 },
  };
  const blend = { blendFunc: { src: gl.SRC_ALPHA, dst: gl.ONE } };
  const flags = { uniforms: uni, transparent: true, depthTest: false, depthWrite: false, ...blend };
  const nodeMesh = new Mesh(gl, { mode: gl.POINTS, geometry: nodeGeo, program: new Program(gl, { vertex: NODE_V, fragment: NODE_F, ...flags }) });
  const edgeMesh = new Mesh(gl, { mode: gl.LINES, geometry: edgeGeo, program: new Program(gl, { vertex: EDGE_V, fragment: EDGE_F, ...flags }) });
  const dustMesh = new Mesh(gl, {
    mode: gl.POINTS,
    geometry: new Geometry(gl, { position: { size: 3, data: dPos }, aR: { size: 1, data: dR } }),
    program: new Program(gl, { vertex: DUST_V, fragment: DUST_F, ...flags }),
  });

  const camera = new Camera(gl, { fov: 38, near: 0.1, far: 60 });
  const root = new Transform();
  [dustMesh, edgeMesh, nodeMesh].forEach((m) => m.setParent(root));

  const state = { p: 0, zoom: 0 };
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, seen: false };
  let raf = 0;
  let alive = true;
  let camZ = 11;
  let aspect = 1;

  const resize = () => {
    const w = innerWidth, h = innerHeight; // the loader covers the whole window
    renderer.setSize(w, h);
    aspect = w / h;
    camera.perspective({ aspect });
    // wide screens use the default distance, tall ones move back so the whole network still fits
    camZ = Math.max(10, (6.2 / Math.tan((38 * Math.PI) / 360) / aspect) * 1.02);
  };
  resize();

  // the neuron under the cursor, found by projecting every neuron to the screen
  const tmp = new Vec3();
  const pick = () => {
    if (!ptr.seen || state.zoom > 0) return -1;
    const reveal = state.p * LAYERS * 1.15; // how many layers have appeared so far
    let best = -1;
    let bd = hoverNode >= 0 ? 0.11 : 0.075; // a neuron that is already hovered is easier to keep
    for (let i = 0; i < NN; i++) {
      if (nodes[i].l > reveal - 0.6) continue;
      tmp.set(nPos[i * 3], nPos[i * 3 + 1], nPos[i * 3 + 2]).applyMatrix4(root.worldMatrix).applyMatrix4(camera.projectionViewMatrix);
      const d = Math.hypot((tmp.x - ptr.tx) * aspect, tmp.y - ptr.ty);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };

  const t0 = performance.now();
  let hovFrame = 0;
  const frame = () => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000;
    ptr.x += (ptr.tx - ptr.x) * 0.05;
    ptr.y += (ptr.ty - ptr.y) * 0.05;
    uni.uTime.value = t;
    uni.uP.value = state.p;
    uni.uBoost.value = state.zoom;
    if (t - uniCycle > CYCLE && t > 0.3) startPass(t);
    root.rotation.y = -1.1 + Math.sin(t * 0.3) * 0.3 + t * 0.07 + ptr.x * 0.4 + state.zoom * 0.5;
    root.rotation.x = 0.2 + ptr.y * 0.15;
    // the closing move: the camera flies through the network
    const z = camZ + (1.2 - camZ) * (state.zoom * state.zoom);
    camera.position.set(0, 0, z);
    camera.lookAt([0, 0, 0]);
    uni.uCamZ.value = z;
    renderer.render({ scene: root, camera });
    if (++hovFrame % 2 === 0) {
      const h = pick();
      if (h !== hoverNode) setHover(h, t);
    }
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
      ptr.seen = true;
    },
    click: () => startPass((performance.now() - t0) / 1000),
    resize,
    dispose: () => {
      alive = false;
      cancelAnimationFrame(raf);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
