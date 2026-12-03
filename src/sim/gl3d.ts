// A tiny 3D layer on top of ogl for the project simulations: lit primitives, lines, points,
// an orbit camera and a projector for the HTML labels. No post-processing, it stays light.
import { Renderer, Camera, Transform, Mesh, Program, Geometry, Sphere, Cylinder, Box, Plane, Vec3, RenderTarget, Texture } from "ogl";
import type { Ctx } from "./mount";

const LIT_V = /* glsl */ `
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, uLightVP;
uniform mat3 normalMatrix;
varying vec3 vN, vW, vON, vOP;
varying vec4 vL;
varying vec2 vUv;
void main() {
  vUv = uv;
  vON = normal;
  vOP = position;
  vN = normalize(normalMatrix * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vL = uLightVP * wp;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// A small physically based shader: metal and roughness, a studio style environment for reflections,
// one shadow-casting key light, ACES tone mapping. Colours are written as sRGB and converted here.
const LIT_F = /* glsl */ `
precision highp float;
varying vec3 vN, vW, vON, vOP;
varying vec4 vL;
varying vec2 vUv;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
uniform vec3 uColor, uEmis, uRimCol, uFog, uLightDir;
uniform float uOpacity, uRim, uSpec, uFogD, uMetal, uRough, uPat, uPatScale, uShadow, uTexel, uMap, uWarp;
uniform sampler2D tShadow, tMap;

float unpack(vec4 c) { return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }

float shadowAt(vec3 N) {
  if (uShadow < 0.5) return 1.0;
  vec3 p = vL.xyz / vL.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float NL = max(dot(N, uLightDir), 0.0);
  float bias = 0.0016 + 0.004 * (1.0 - NL);
  float s = 0.0;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++) {
      float d = unpack(texture2D(tShadow, p.xy + vec2(float(i), float(j)) * uTexel * 1.4));
      s += (p.z - bias <= d || d >= 0.9999) ? 1.0 : 0.0;
    }
  return s / 9.0;
}

// the environment: a cool sky above, a dark floor, two ceiling light panels and a window on one side
vec3 env(vec3 d, float rough) {
  float t = d.y * 0.5 + 0.5;
  vec3 sky = mix(vec3(0.16, 0.19, 0.21), vec3(0.62, 0.72, 0.78), smoothstep(0.25, 1.0, t));
  vec3 gnd = vec3(0.07, 0.08, 0.085);
  vec3 c = mix(gnd, sky, smoothstep(0.42, 0.58, t));
  c = mix(c, vec3(0.34, 0.37, 0.37), 1.0 - smoothstep(0.0, 0.5, abs(d.y))); // the room's walls all around
  float w = 0.04 + rough * 0.55;
  float soft = mix(1.0, 0.12, smoothstep(0.3, 0.9, rough)); // a wide blurred box would otherwise wash out matte surfaces
  c += soft * vec3(3.4, 3.3, 3.1) * smoothstep(0.9 - w, 0.94 + w * 0.2, dot(d, normalize(vec3(-0.35, 0.92, 0.25))));
  c += soft * vec3(2.6, 2.7, 2.7) * smoothstep(0.9 - w, 0.94 + w * 0.2, dot(d, normalize(vec3(0.3, 0.92, -0.35))));
  c += vec3(1.1, 1.3, 1.5) * smoothstep(0.78 - w, 0.84 + w * 0.2, dot(d, normalize(vec3(0.95, 0.3, 0.1))));
  return c;
}

void main() {
  vec3 Nv = normalize(vN);
  if (!gl_FrontFacing) Nv = -Nv;
  vec3 N = normalize(Nv * mat3(viewMatrix)); // view space normal back to world space
  vec3 V = normalize(cameraPosition - vW);
  float NV = max(dot(N, V), 0.0);
  vec3 albedo = pow(uColor, vec3(2.2));
  if (uMap > 0.5) {
    // a photo projected onto the front of the mesh, faded out toward the sides where it would smear
    vec3 on = gl_FrontFacing ? vON : -vON; // outward normal, whatever the winding
    float front = smoothstep(0.12, 0.5, on.z);
    vec2 uv = vUv;
    float ring = 0.0;
    if (uWarp > 0.0) {
      // a manipulated face: the blended region is slightly warped and its tone drifts from the rest of the head
      float e = length(vec2(vOP.x / 0.7, (vOP.y - 0.05) / 0.62));
      ring = smoothstep(0.55, 0.95, e) * (1.0 - smoothstep(1.0, 1.15, e));
      uv += uWarp * ring * vec2(sin(vOP.y * 34.0), cos(vOP.x * 30.0)) * 0.0035;
    }
    vec4 tx = texture2D(tMap, uv);
    vec3 tc = pow(tx.rgb, vec3(2.2));
    if (uWarp > 0.0) {
      float inside = 1.0 - smoothstep(0.85, 1.0, length(vec2(vOP.x / 0.7, (vOP.y - 0.05) / 0.62)));
      tc *= mix(vec3(1.0), vec3(0.92, 1.05, 0.94), uWarp * inside);
    }
    albedo = mix(albedo, tc, front * tx.a);
  }
  if (uPat > 0.5) {
    // floor tiles with grout lines, in world space so they stay put
    vec2 g = abs(fract(vW.xz * uPatScale) - 0.5);
    float line = smoothstep(0.455, 0.485, max(g.x, g.y));
    albedo *= 1.0 - 0.55 * line * step(0.5, N.y);
    albedo *= 0.94 + 0.06 * sin(floor(vW.x * uPatScale) * 12.9 + floor(vW.z * uPatScale) * 78.2);
  }
  float metal = uMetal;
  float rough = clamp(uRough, 0.05, 1.0);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 diff = albedo * (1.0 - metal);

  vec3 L = uLightDir;
  float NL = max(dot(N, L), 0.0);
  float sh = shadowAt(N);
  float ao = mix(0.5, 1.0, smoothstep(0.0, 0.7, vW.y));
  ao = mix(1.0, ao, step(N.y, 0.6));
  vec3 amb = mix(vec3(0.07, 0.08, 0.09), vec3(0.36, 0.42, 0.47), N.y * 0.5 + 0.5) * ao;
  vec3 key = vec3(2.1, 2.0, 1.85);

  vec3 H = normalize(L + V);
  float shin = clamp(2.0 / (rough * rough) - 2.0, 4.0, 400.0);
  float spec = pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / 25.0;
  vec3 Fd = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);
  vec3 col = diff * (amb + key * NL * sh * 0.5);
  col += key * Fd * spec * NL * sh * uSpec * 2.0;

  vec3 R = reflect(-V, N);
  vec3 Fe = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - NV, 5.0);
  col += env(normalize(mix(R, N, rough * rough)), rough) * Fe * mix(0.45, 1.0, sh) * ao;

  vec3 rimC = pow(uRimCol, vec3(2.2));
  col += rimC * pow(1.0 - NV, 4.0) * uRim * 0.14;
  col += pow(uEmis, vec3(2.2));

  col *= 1.3;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  float f = clamp((length(cameraPosition - vW) - 4.0) / uFogD, 0.0, 1.0) * 0.85;
  gl_FragColor = vec4(mix(col, uFog, f), uOpacity);
}`;

const SHADOW_V = /* glsl */ `
attribute vec3 position;
uniform mat4 modelMatrix, uLightVP;
varying float vZ;
void main() {
  vec4 p = uLightVP * modelMatrix * vec4(position, 1.0);
  vZ = p.z / p.w * 0.5 + 0.5;
  gl_Position = p;
}`;
const SHADOW_F = /* glsl */ `
precision highp float;
varying float vZ;
void main() {
  vec4 enc = fract(vec4(1.0, 255.0, 65025.0, 16581375.0) * clamp(vZ, 0.0, 0.99999));
  enc -= enc.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
  gl_FragColor = enc;
}`;

const FLAT_V = /* glsl */ `
attribute vec3 position;
attribute vec3 color;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uSize, uDpr;
varying vec3 vC;
void main() {
  vC = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uDpr * (6.0 / -mv.z);
}`;

const FLAT_F = /* glsl */ `
precision highp float;
varying vec3 vC;
uniform vec3 uColor;
uniform float uOpacity, uUseAttr, uRound;
void main() {
  if (uRound > 0.5) {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
  }
  vec3 c = mix(uColor, vC, uUseAttr);
  gl_FragColor = vec4(c, uOpacity);
}`;

export type RGB = [number, number, number];
export const rgb = (hex: string): RGB => {
  const h = hex.replace("#", "").trim();
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export interface LitOpts {
  color?: RGB;
  emis?: RGB;
  rim?: number;
  spec?: number;
  opacity?: number;
  metal?: number; // 0 plastic, cloth, skin ... 1 bare metal
  rough?: number; // 0.05 mirror ... 1 matte
  tiles?: number; // floor tiles per metre, 0 for none
  cast?: boolean; // casts a shadow, on by default
  map?: Texture; // a photo projected on the front of the mesh through its uv
}

export function createStage(ctx: Ctx) {
  const renderer = new Renderer({ canvas: ctx.canvas, alpha: true, antialias: true, dpr: ctx.dpr, powerPreference: "high-performance" });
  const gl = renderer.gl;
  if (!gl) throw new Error("no webgl");
  gl.clearColor(0, 0, 0, 0);
  const camera = new Camera(gl, { fov: 38, near: 0.1, far: 60 });
  const scene = new Transform();
  const bgRGB = rgb("#0b0e0f");

  // orbit state: the camera sits on a sphere around the target, pointer drag moves it with easing
  const cam = { yaw: 0.6, pitch: 0.42, dist: 9, tx: 0, ty: 0.8, tz: 0 };
  const goal = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist };
  let drag = false;
  let lx = 0;
  let ly = 0;
  let idle = 0;
  const el = ctx.canvas;
  const down = (e: PointerEvent) => {
    if (ctx.pointer.capture) return;
    drag = true;
    lx = e.clientX;
    ly = e.clientY;
    idle = 0;
    el.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    goal.yaw -= (e.clientX - lx) * 0.006;
    goal.pitch = Math.max(0.05, Math.min(1.35, goal.pitch + (e.clientY - ly) * 0.005));
    lx = e.clientX;
    ly = e.clientY;
  };
  const up = () => (drag = false);
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      goal.dist = Math.max(4, Math.min(16, goal.dist + e.deltaY * 0.01));
    },
    { passive: false }
  );

  function resize() {
    renderer.dpr = ctx.dpr;
    renderer.setSize(ctx.w, ctx.h);
    camera.perspective({ aspect: ctx.w / ctx.h });
  }
  resize();

  // one directional key light with a shadow map, packed into an 8-bit colour target so it works everywhere
  const SM = 1024;
  const shadowTarget = new RenderTarget(gl, { width: SM, height: SM, minFilter: gl.NEAREST, magFilter: gl.NEAREST, depth: true });
  const lightCam = new Camera(gl, { left: -9, right: 9, bottom: -9, top: 9, near: 1, far: 50 });
  const lightDir = new Vec3(-0.45, 0.8, 0.5).normalize();
  const lightVP = lightCam.projectionViewMatrix;
  const shadowProgram = new Program(gl, { vertex: SHADOW_V, fragment: SHADOW_F, uniforms: { uLightVP: { value: lightVP } }, cullFace: null });
  const blank = new Texture(gl, { image: new Uint8Array([255, 255, 255, 255]), width: 1, height: 1, generateMipmaps: false });
  const litMeshes: Mesh[] = [];
  const others: Mesh[] = [];
  let shadowsOn = true;

  const litUniforms = (o: LitOpts) => ({
    uColor: { value: o.color ?? [0.7, 0.75, 0.74] },
    uEmis: { value: o.emis ?? [0, 0, 0] },
    uRimCol: { value: ctx.col.sig },
    uRim: { value: o.rim ?? 0.35 },
    uSpec: { value: o.spec ?? 0.35 },
    uMetal: { value: o.metal ?? 0 },
    uRough: { value: o.rough ?? 0.6 },
    uPat: { value: o.tiles ? 1 : 0 },
    uPatScale: { value: o.tiles ?? 1 },
    uOpacity: { value: o.opacity ?? 1 },
    uFog: { value: bgRGB },
    uFogD: { value: 44 },
    uLightDir: { value: [lightDir.x, lightDir.y, lightDir.z] },
    uLightVP: { value: lightVP },
    uShadow: { value: 1 },
    uTexel: { value: 1 / SM },
    tShadow: { value: shadowTarget.texture },
    tMap: { value: o.map ?? blank },
    uMap: { value: o.map ? 1 : 0 },
    uWarp: { value: 0 },
  });

  function lit(geometry: Geometry, o: LitOpts = {}, parent: Transform = scene) {
    const program = new Program(gl, { vertex: LIT_V, fragment: LIT_F, uniforms: litUniforms(o), transparent: (o.opacity ?? 1) < 1, depthWrite: (o.opacity ?? 1) >= 1, cullFace: null });
    const mesh = new Mesh(gl, { geometry, program });
    mesh.setParent(parent);
    (mesh as any).cast = o.cast ?? (o.opacity ?? 1) >= 1;
    litMeshes.push(mesh);
    return mesh;
  }
  const u = (m: Mesh) => m.program.uniforms as Record<string, { value: any }>;

  const geo = {
    sphere: (r = 0.5, seg = 20) => new Sphere(gl, { radius: r, widthSegments: seg, heightSegments: Math.round(seg * 0.7) }),
    cyl: (rt = 0.1, rb = 0.1, h = 1, seg = 16) => new Cylinder(gl, { radiusTop: rt, radiusBottom: rb, height: h, radialSegments: seg }),
    box: (w = 1, h = 1, d = 1) => new Box(gl, { width: w, height: h, depth: d }),
    plane: (w = 1, h = 1) => new Plane(gl, { width: w, height: h }),
    // a smooth solid of revolution from a profile of [radius, y] pairs, used for torsos, heads, bottles
    lathe: (profile: [number, number][], seg = 24) => {
      const rows = profile.length;
      const pos = new Float32Array(rows * (seg + 1) * 3);
      const nor = new Float32Array(pos.length);
      const uvs = new Float32Array(rows * (seg + 1) * 2);
      const idx: number[] = [];
      for (let j = 0; j < rows; j++) {
        const prev = profile[Math.max(0, j - 1)], next = profile[Math.min(rows - 1, j + 1)];
        const tr = next[0] - prev[0], ty = next[1] - prev[1];
        const tl = Math.hypot(tr, ty) || 1;
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2;
          const o = (j * (seg + 1) + i) * 3;
          pos[o] = Math.cos(a) * profile[j][0];
          pos[o + 1] = profile[j][1];
          pos[o + 2] = Math.sin(a) * profile[j][0];
          nor[o] = (Math.cos(a) * ty) / tl;
          nor[o + 1] = -tr / tl;
          nor[o + 2] = (Math.sin(a) * ty) / tl;
          uvs[(j * (seg + 1) + i) * 2] = i / seg;
          uvs[(j * (seg + 1) + i) * 2 + 1] = j / (rows - 1);
        }
      }
      for (let j = 0; j < rows - 1; j++)
        for (let i = 0; i < seg; i++) {
          const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      return new Geometry(gl, { position: { size: 3, data: pos }, normal: { size: 3, data: nor }, uv: { size: 2, data: uvs }, index: { data: new Uint16Array(idx) } });
    },
  };

  // a flat shadow blob under a thing, soft edge
  function blob(r: number, opacity = 0.5) {
    const program = new Program(gl, {
      vertex: /* glsl */ `attribute vec3 position; attribute vec2 uv; uniform mat4 modelViewMatrix, projectionMatrix; varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragment: /* glsl */ `precision highp float; varying vec2 vUv; uniform float uOpacity; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.0,0.0,0.0, smoothstep(1.0, 0.0, d) * uOpacity); }`,
      uniforms: { uOpacity: { value: opacity } },
      transparent: true,
      depthWrite: false,
    });
    const m = new Mesh(gl, { geometry: new Plane(gl, { width: r * 2, height: r * 2 }), program });
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    m.setParent(scene);
    others.push(m);
    return m;
  }

  // lines: a fixed buffer, the scene fills it every frame
  function lines(max: number, o: { color?: RGB; opacity?: number; vertexColor?: boolean } = {}) {
    const pos = new Float32Array(max * 6);
    const col = new Float32Array(max * 6);
    const geometry = new Geometry(gl, { position: { size: 3, data: pos, usage: gl.DYNAMIC_DRAW }, color: { size: 3, data: col, usage: gl.DYNAMIC_DRAW } });
    const program = new Program(gl, {
      vertex: FLAT_V,
      fragment: FLAT_F,
      uniforms: { uColor: { value: o.color ?? ctx.col.sig }, uOpacity: { value: o.opacity ?? 1 }, uUseAttr: { value: o.vertexColor ? 1 : 0 }, uSize: { value: 1 }, uDpr: { value: 1 }, uRound: { value: 0 } },
      transparent: true,
      depthWrite: false,
    });
    const mesh = new Mesh(gl, { geometry, program, mode: gl.LINES });
    mesh.frustumCulled = false;
    mesh.setParent(scene);
    others.push(mesh);
    let n = 0;
    return {
      mesh,
      color: (c: RGB) => (program.uniforms.uColor.value = c),
      opacity: (v: number) => (program.uniforms.uOpacity.value = v),
      clear() {
        n = 0;
      },
      seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, c?: RGB) {
        if (n >= max) return;
        const i = n * 6;
        pos[i] = ax; pos[i + 1] = ay; pos[i + 2] = az;
        pos[i + 3] = bx; pos[i + 4] = by; pos[i + 5] = bz;
        if (c) col.set([c[0], c[1], c[2], c[0], c[1], c[2]], i);
        n++;
      },
      poly(pts: number[][], close = false, c?: RGB) {
        for (let k = 0; k < pts.length - 1; k++) this.seg(pts[k][0], pts[k][1], pts[k][2], pts[k + 1][0], pts[k + 1][1], pts[k + 1][2], c);
        if (close && pts.length > 2) this.seg(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[pts.length - 1][2], pts[0][0], pts[0][1], pts[0][2], c);
      },
      box(cx: number, cy: number, cz: number, w: number, h: number, d: number, c?: RGB) {
        const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
        const P = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
        for (let k = 0; k < 4; k++) {
          const a = P[k], b = P[(k + 1) % 4], c2 = P[k + 4], d2 = P[((k + 1) % 4) + 4];
          this.seg(a[0], a[1], a[2], b[0], b[1], b[2], c);
          this.seg(c2[0], c2[1], c2[2], d2[0], d2[1], d2[2], c);
          this.seg(a[0], a[1], a[2], c2[0], c2[1], c2[2], c);
        }
      },
      flush() {
        const g = geometry.attributes;
        g.position.needsUpdate = true;
        g.color.needsUpdate = true;
        geometry.setDrawRange(0, n * 2);
      },
    };
  }

  // points with a per-point colour
  function points(count: number, size = 2.2, round = true) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const geometry = new Geometry(gl, { position: { size: 3, data: pos, usage: gl.DYNAMIC_DRAW }, color: { size: 3, data: col, usage: gl.DYNAMIC_DRAW } });
    const program = new Program(gl, {
      vertex: FLAT_V,
      fragment: FLAT_F,
      uniforms: { uColor: { value: ctx.col.sig }, uOpacity: { value: 1 }, uUseAttr: { value: 1 }, uSize: { value: size }, uDpr: { value: ctx.dpr }, uRound: { value: round ? 1 : 0 } },
      transparent: true,
      depthWrite: false,
    });
    const mesh = new Mesh(gl, { geometry, program, mode: gl.POINTS });
    mesh.frustumCulled = false;
    mesh.setParent(scene);
    others.push(mesh);
    return {
      mesh,
      pos,
      col,
      size: (v: number) => (program.uniforms.uSize.value = v),
      opacity: (v: number) => (program.uniforms.uOpacity.value = v),
      push() {
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
      },
      range(n: number) {
        geometry.setDrawRange(0, n);
      },
    };
  }

  // flat coloured quads on a plane, one draw call, each with its own colour and alpha. Used for heat cells and coverage maps
  function cells(rects: [number, number, number, number, number][]) {
    const n = rects.length;
    const pos = new Float32Array(n * 12);
    const col = new Float32Array(n * 16);
    const idx = new Uint16Array(n * 6);
    rects.forEach(([x, y, z, w, d], i) => {
      const o = i * 12;
      pos.set([x - w / 2, y, z - d / 2, x + w / 2, y, z - d / 2, x + w / 2, y, z + d / 2, x - w / 2, y, z + d / 2], o);
      idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2], i * 6);
    });
    const geometry = new Geometry(gl, { position: { size: 3, data: pos }, color: { size: 4, data: col, usage: gl.DYNAMIC_DRAW }, index: { data: idx } });
    const program = new Program(gl, {
      vertex: /* glsl */ `attribute vec3 position; attribute vec4 color; uniform mat4 modelViewMatrix, projectionMatrix; varying vec4 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragment: /* glsl */ `precision highp float; varying vec4 vC; void main(){ gl_FragColor = vC; }`,
      transparent: true,
      depthWrite: false,
      cullFace: null,
    });
    const mesh = new Mesh(gl, { geometry, program });
    mesh.frustumCulled = false;
    mesh.setParent(scene);
    others.push(mesh);
    return {
      mesh,
      set(i: number, c: RGB, a: number) {
        for (let k = 0; k < 4; k++) col.set([c[0], c[1], c[2], a], (i * 4 + k) * 4);
      },
      push() {
        geometry.attributes.color.needsUpdate = true;
      },
    };
  }

  // a ground grid that fades out
  function grid(size = 14, step = 1, c: RGB = [0.5, 0.58, 0.56], opacity = 0.28) {
    const n = Math.floor(size / step) + 1;
    const l = lines(n * 2 + 2, { color: c, opacity });
    const h = size / 2;
    for (let i = 0; i < n; i++) {
      const v = -h + i * step;
      l.seg(v, 0, -h, v, 0, h);
      l.seg(-h, 0, v, h, 0, v);
    }
    l.flush();
    return l;
  }

  const v3 = new Vec3();
  // world point to canvas pixels, plus whether it is in front of the camera
  function project(x: number, y: number, z: number) {
    v3.set(x, y, z);
    camera.project(v3);
    return { x: (v3.x * 0.5 + 0.5) * ctx.w, y: (1 - (v3.y * 0.5 + 0.5)) * ctx.h, ok: v3.z < 1 && v3.z > -1 };
  }
  // canvas pixels to a point on the plane y = h, used for dragging things on the floor
  function floorPoint(px: number, py: number, h = 0) {
    const nx = (px / ctx.w) * 2 - 1;
    const ny = -((py / ctx.h) * 2 - 1);
    const a = new Vec3(nx, ny, -1);
    const b = new Vec3(nx, ny, 1);
    camera.unproject(a);
    camera.unproject(b);
    const t = (h - a.y) / (b.y - a.y);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }

  function render(dt: number, t: number, sway = true) {
    idle += dt;
    if (sway && !drag && idle > 4) goal.yaw += Math.sin(t * 0.25) * dt * 0.05;
    const k = 1 - Math.exp(-dt * 6);
    cam.yaw += (goal.yaw - cam.yaw) * k;
    cam.pitch += (goal.pitch - cam.pitch) * k;
    cam.dist += (goal.dist - cam.dist) * k;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * cam.dist, cam.ty + Math.sin(cam.pitch) * cam.dist, cam.tz + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt([cam.tx, cam.ty, cam.tz]);
    camera.updateMatrixWorld();
    if (shadowsOn) shadowPass();
    renderer.render({ scene, camera });
  }

  // render the casters from the light into the shadow target, then put every program back
  function shadowPass() {
    lightCam.position.set(cam.tx + lightDir.x * 20, cam.ty + lightDir.y * 20, cam.tz + lightDir.z * 20);
    lightCam.lookAt([cam.tx, 0, cam.tz]);
    lightCam.updateMatrixWorld();
    const saved: [Mesh, any][] = [];
    const hidden: Mesh[] = [];
    for (const m of litMeshes) {
      if ((m as any).cast && m.visible) {
        saved.push([m, m.program]);
        m.program = shadowProgram;
      } else if (m.visible) {
        m.visible = false;
        hidden.push(m);
      }
    }
    for (const m of others) {
      if (m.visible) {
        m.visible = false;
        hidden.push(m);
      }
    }
    gl.clearColor(1, 1, 1, 1);
    renderer.render({ scene, camera: lightCam, target: shadowTarget });
    gl.clearColor(0, 0, 0, 0);
    for (const [m, pr] of saved) m.program = pr;
    for (const m of hidden) m.visible = true;
  }

  // themes change the accent, every lit material follows it
  const accent: Mesh[] = [];
  ctx.onTheme(() => {
    for (const m of accent) u(m).uRimCol.value = ctx.col.sig;
  });

  return {
    gl,
    renderer,
    camera,
    scene,
    cam,
    goal,
    lit,
    u,
    geo,
    blob,
    lines,
    points,
    cells,
    grid,
    project,
    floorPoint,
    resize,
    render,
    accent,
    lightDir,
    Texture,
    setShadows(on: boolean) {
      shadowsOn = on;
      for (const m of litMeshes) u(m).uShadow.value = on ? 1 : 0;
    },
    dispose() {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
