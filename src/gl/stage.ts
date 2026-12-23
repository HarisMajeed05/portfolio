// One renderer for the whole site. It draws one scene, or two while the iris opens from one to the next,
// then adds bloom, tone mapping and fine grain. The grain also keeps the dark gradients free of banding.
import { Color, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, NoToneMapping, type PerspectiveCamera, type Texture } from "three";
import { NOISE, SILK } from "./glsl";

export type Pointer = { x: number; y: number; vx: number; vy: number; on: boolean; down: boolean };
export interface World {
  scene: Scene; camera: PerspectiveCamera; pal: Color[];
  /** p runs 0 to 1 while the scene is pinned, below 0 and above 1 while it comes and goes */
  update(dt: number, t: number, p: number, ptr: Pointer): void;
  resize?(w: number, h: number): void;
  bloom?: number;
}
export const pal = (...h: string[]) => h.map((x) => new Color(x));
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const damp = (a: number, b: number, l: number, dt: number) => lerp(a, b, 1 - Math.exp(-l * dt));

const VS = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }", quad = new PlaneGeometry(2, 2);

/** the satin gradient behind a scene */
export function backdrop(colours: Color[], o: { zoom?: number; light?: number; contrast?: number; seed?: number; mask?: string } = {}) {
  const m = new ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: VS,
    uniforms: { uPal: { value: colours }, uT: { value: 0 }, uSilk: { value: new Vector4(o.zoom ?? 1, o.light ?? 1, o.contrast ?? 1.4, o.seed ?? 0) }, uA: { value: 1.6 }, uOff: { value: new Vector2() } },
    fragmentShader: NOISE + SILK + `varying vec2 v; uniform float uA; uniform vec2 uOff; void main(){ vec2 p = (v - .5) * vec2(uA, 1.) * 2.; vec3 c = silk(p + uOff); float k = ${o.mask ?? "1."}; gl_FragColor = vec4(mix(uPal[0] * .55, c, k), 1.); }`,
  });
  const mesh = new Mesh(quad, m); mesh.frustumCulled = false; mesh.renderOrder = -1000; return Object.assign(mesh, { u: m.uniforms });
}

export function createStage(canvas: HTMLCanvasElement, small: boolean) {
  const gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }); gl.toneMapping = NoToneMapping; gl.info.autoReset = true;
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75), W = 0, H = 0;
  const T = (samples = 0, depth = false) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples, depthBuffer: depth, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  const A = T(4, true), B = T(4, true), M = T(), down = Array.from({ length: 5 }, () => T()), up = Array.from({ length: 4 }, () => T());
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), holder = new Scene(), q = new Mesh(quad); q.frustumCulled = false; holder.add(q);
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { q.material = m; gl.setRenderTarget(to); gl.render(holder, cam); };
  const mat = (uniforms: any, fs: string) => new ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, uniforms, fragmentShader: "varying vec2 v;" + fs });
  const tex = () => ({ value: null as Texture | null });

  // nine blades, slightly rounded, turning while they open
  const mix = mat({ a: tex(), b: tex(), k: { value: 0 }, asp: { value: 1 }, soft: { value: 0 }, tint: { value: new Color("#ffd9b0") } }, /* glsl */ `
    uniform sampler2D a, b; uniform float k, asp, soft; uniform vec3 tint;
    float iris(vec2 p, float r, float turn){ float n = 6.2831853 / 9., an = atan(p.y, p.x) + turn, s = mod(an, n) - n * .5, l = length(p); float poly = l * cos(s) / cos(n * .5); return mix(poly, l, .35 + .5 * smoothstep(.0, 1.2, r)) - r; }
    void main(){
      vec2 c = (v - .5) * vec2(asp, 1.);
      if (soft > .5) { gl_FragColor = mix(texture2D(a, v), texture2D(b, v), smoothstep(0., 1., k)); return; }
      float R = k * k * (.35 + .65 * k) * (length(vec2(asp, 1.)) * .5 + .12), d = iris(c, R, (1. - k) * 1.5), w = .012 + .05 * k;
      // A is pushed outward by the opening, B arrives slightly large and settles
      vec2 dir = normalize(c + 1e-5) / vec2(asp, 1.); float push = exp(-max(d, 0.) * 9.) * .055 * smoothstep(0., .2, k);
      vec2 ua = .5 + (v - .5) * (1. - .1 * k) - dir * push, ub = .5 + (v - .5) * (1. - .16 * (1. - k)) + dir * exp(min(d, 0.) * 14.) * .05 * (1. - k);
      vec3 ca = vec3(texture2D(a, ua - dir * push * .25).r, texture2D(a, ua).g, texture2D(a, ua + dir * push * .25).b) * (1. - .75 * exp(-max(d, 0.) * 5.) * smoothstep(0., .15, k)) * (1. - .35 * k);
      float e = exp(min(d, 0.) * 14.) * .012 * (1. - k); vec3 cb = vec3(texture2D(b, ub - dir * e).r, texture2D(b, ub).g, texture2D(b, ub + dir * e).b);
      float m = 1. - smoothstep(-.0025, .0025, d), rim = exp(-abs(d) / .0035) * .8 + exp(-abs(d) / .03) * .16;
      gl_FragColor = vec4(mix(ca, cb, m) + tint * rim * smoothstep(0., .06, k) * (1. - smoothstep(.75, 1., k)), 1.);
    }`);
  const dn = mat({ s: tex(), px: { value: new Vector2() }, first: { value: 0 } }, /* glsl */ `
    uniform sampler2D s; uniform vec2 px; uniform float first;
    vec3 f(vec2 o){ vec3 c = max(texture2D(s, v + o * px).rgb, 0.); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.7, l); c = c / (1. + l * .12); } return c; }
    void main(){ gl_FragColor = vec4(f(vec2(0.)) * .25 + (f(vec2(-1.,-1.)) + f(vec2(1.,-1.)) + f(vec2(-1.,1.)) + f(vec2(1.,1.))) * .125 + (f(vec2(-2.,0.)) + f(vec2(2.,0.)) + f(vec2(0.,-2.)) + f(vec2(0.,2.))) * .0625, 1.); }`);
  const upm = mat({ s: tex(), n: tex(), px: { value: new Vector2() }, r: { value: .75 } }, /* glsl */ `
    uniform sampler2D s, n; uniform vec2 px; uniform float r; vec3 f(vec2 o){ return texture2D(s, v + o * px).rgb; }
    void main(){ vec3 c = f(vec2(0.)) * .25 + (f(vec2(-1.,0.)) + f(vec2(1.,0.)) + f(vec2(0.,-1.)) + f(vec2(0.,1.))) * .125 + (f(vec2(-1.,-1.)) + f(vec2(1.,-1.)) + f(vec2(-1.,1.)) + f(vec2(1.,1.))) * .0625; gl_FragColor = vec4(texture2D(n, v).rgb + c * r, 1.); }`);
  const out = mat({ s: tex(), g: tex(), bloom: { value: .5 }, t: { value: 0 }, asp: { value: 1 }, vig: { value: .55 }, fade: { value: 1 } }, /* glsl */ `
    uniform sampler2D s, g; uniform float bloom, t, asp, vig, fade;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){
      vec2 c = v - .5; float r = dot(c, c); vec3 col = vec3(texture2D(s, v + c * r * .004).r, texture2D(s, v).g, texture2D(s, v - c * r * .004).b) + texture2D(g, v).rgb * bloom;
      col *= 1. - vig * smoothstep(.08, .62, r * 1.35); col = aces(col * .92); col = pow(col, vec3(1. / 2.2));
      float n = h(gl_FragCoord.xy + fract(t) * 511.) + h(gl_FragCoord.xy + fract(t * 1.37) * 317. + 91.) - 1.; col += n * mix(.016, .008, dot(col, vec3(.33)));
      gl_FragColor = vec4(col * fade, 1.);
    }`);

  const api = {
    gl, W: 0, H: 0, fade: 1, vig: .55,
    resize(w: number, h: number) {
      W = api.W = w; H = api.H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); const x = Math.round(w * dpr), y = Math.round(h * dpr);
      A.setSize(x, y); B.setSize(x, y); M.setSize(x, y); down.forEach((r, i) => r.setSize(Math.max(2, x >> (i + 1)), Math.max(2, y >> (i + 1)))); up.forEach((r, i) => r.setSize(Math.max(2, x >> (i + 1)), Math.max(2, y >> (i + 1))));
      mix.uniforms.asp.value = out.uniforms.asp.value = w / h;
    },
    fit(o: World) { o.camera.aspect = W / H; o.resize?.(W, H); o.camera.updateProjectionMatrix(); },
    quality(k: number) { dpr = Math.max(.7, dpr * k); api.resize(W, H); return dpr; }, get dpr() { return dpr; },
    /** builds the shaders of a scene without blocking. They depend on the target, so it has to be set first */
    async ready(o: World) { gl.setRenderTarget(B); const p = gl.compileAsync(o.scene, o.camera); gl.setRenderTarget(null); await p; },
    warm(o: World) { gl.setRenderTarget(B); gl.render(o.scene, o.camera); gl.setRenderTarget(null); },
    draw(a: World, b: World | null, k: number, soft: boolean, t: number) {
      const two = b && k > .001; let src = A.texture;
      if (!two || k < .999) { gl.setRenderTarget(A); gl.render(a.scene, a.camera); }
      if (two) { gl.setRenderTarget(B); gl.render(b.scene, b.camera); if (k >= .999) src = B.texture; else { mix.uniforms.a.value = A.texture; mix.uniforms.b.value = B.texture; mix.uniforms.k.value = k; mix.uniforms.soft.value = soft ? 1 : 0; mix.uniforms.tint.value.copy(b.pal[3]); pass(mix, M); src = M.texture; } }
      let s = src, r = { width: A.width, height: A.height }; down.forEach((d, i) => { dn.uniforms.s.value = s; dn.uniforms.first.value = i ? 0 : 1; dn.uniforms.px.value.set(1 / r.width, 1 / r.height); pass(dn, d); s = d.texture; r = d; });
      for (let i = 3; i >= 0; i--) { const from = i === 3 ? down[4] : up[i + 1]; upm.uniforms.s.value = from.texture; upm.uniforms.n.value = down[i].texture; upm.uniforms.px.value.set(1 / from.width, 1 / from.height); pass(upm, up[i]); }
      out.uniforms.s.value = src; out.uniforms.g.value = up[0].texture; out.uniforms.bloom.value = lerp(a.bloom ?? .35, b?.bloom ?? a.bloom ?? .35, two ? k : 0); out.uniforms.t.value = t % 10; out.uniforms.fade.value = api.fade; out.uniforms.vig.value = api.vig; pass(out, null);
    },
  };
  return api;
}
export type Stage = ReturnType<typeof createStage>;
export { Vector3 };
