import { IRON } from "./iron";
// The camera and the darkroom. The world is developed in one colour, and hot colours only exist inside the box a model is looking at.
import { Color, HalfFloatType, LinearFilter, Mesh, NoToneMapping, OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type Camera, type Object3D, type PerspectiveCamera, type Texture } from "three";
export type Pointer = { x: number; y: number; vx: number; vy: number; on: boolean; down: boolean };
export type Rect = { x: number; y: number; w: number; h: number };
/** something a model found: a few points in the world and what it is called */
export type Mark = { id: string; label: string; pts: Vector3[]; pad?: number; main?: boolean; dim?: boolean };
export interface World { scene: Scene; camera: PerspectiveCamera | OrthographicCamera; update(dt: number, t: number, p: number, ptr: Pointer): void; marks(): Mark[]; resize?(w: number, h: number): void; seen?(on: boolean): void; exposure?: number; raw?: boolean; contrast?: number; bloom?: number; vig?: number; rects?(): (Rect & { id: string; label: string; main?: boolean })[] }
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, damp = (a: number, b: number, l: number, dt: number) => lerp(a, b, 1 - Math.exp(-l * dt));
const VS = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }", quad = new PlaneGeometry(2, 2), HASH = "float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }";

const tone = (n: string) => { const h = parseInt(getComputedStyle(document.documentElement).getPropertyValue(n).trim().slice(1), 16) || 0; return new Vector3((h >> 16) & 255, (h >> 8) & 255, h & 255).divideScalar(255); };
export function createStage(canvas: HTMLCanvasElement, small: boolean) {
  const gl = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false }); gl.toneMapping = NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.localClippingEnabled = true; gl.setClearColor(0x000000, 1);
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.6); const T = (samples = 0, depth = false) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples, depthBuffer: depth, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }), A = T(4, true), B = T(4, true), S = T(small ? 0 : 4, true), M = T(), down = Array.from({ length: 5 }, () => T()), up = Array.from({ length: 4 }, () => T());
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), holder = new Scene(), q = new Mesh(quad); q.frustumCulled = false; holder.add(q); const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { q.material = m; gl.setRenderTarget(to); gl.render(holder, cam); }, tex = () => ({ value: null as Texture | null }), mat = (uniforms: any, fs: string) => new ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, uniforms, fragmentShader: "varying vec2 v;" + HASH + fs });

  // One scene breaks into big pixels and the next one resolves out of them. The wave runs up the picture.
  const mix = mat({ a: tex(), b: tex(), k: { value: 0 }, res: { value: new Vector2() }, ea: { value: 1 }, eb: { value: 1 } }, /* glsl */ `uniform sampler2D a, b; uniform float k, ea, eb; uniform vec2 res;
    void main(){ float big = max(24., floor(res.y / 18.)); vec2 px = v * res, c = floor(px / big); float r = h1(c + 3.) * .34 + (c.y * big / res.y) * .5, q = clamp((k * 1.42 - r) / .58, 0., 1.), d = abs(q - .5) * 2.;
      vec2 za = (v - .5) * (1. - .2 * k * k) + .5, zb = (v - .5) * (1. + .16 * (1. - k) * (1. - k)) + .5, zz = q < .5 ? za : clamp(zb, 0., 1.); float s = d > .97 ? 0. : d > .74 ? big / 8. : d > .46 ? big / 4. : d > .2 ? big / 2. : big; vec2 pz = zz * res, u = s < 1. ? zz : (floor(pz / s) + .5) * s / res; vec3 x = q < .5 ? texture2D(a, u).rgb * ea : texture2D(b, u).rgb * eb; float lift = 1. + .55 * (1. - d) * (h1(floor(px / max(s, 1.))) - .4); gl_FragColor = vec4(x * mix(1., lift, step(1., s)), 1.); }`);
  const dn = mat({ s: tex(), px: { value: new Vector2() }, first: { value: 0 } }, /* glsl */ `uniform sampler2D s; uniform vec2 px; uniform float first; vec3 f(vec2 o){ vec3 c = max(texture2D(s, v + o * px).rgb, 0.); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.7, 2., l); c /= 1. + l * .12; } return c; }
    void main(){ gl_FragColor = vec4(f(vec2(0.)) * .25 + (f(vec2(-1.,-1.)) + f(vec2(1.,-1.)) + f(vec2(-1.,1.)) + f(vec2(1.,1.))) * .125 + (f(vec2(-2.,0.)) + f(vec2(2.,0.)) + f(vec2(0.,-2.)) + f(vec2(0.,2.))) * .0625, 1.); }`);
  const upm = mat({ s: tex(), n: tex(), px: { value: new Vector2() } }, /* glsl */ `uniform sampler2D s, n; uniform vec2 px; vec3 f(vec2 o){ return texture2D(s, v + o * px).rgb; } void main(){ vec3 c = f(vec2(0.)) * .25 + (f(vec2(-1.,0.)) + f(vec2(1.,0.)) + f(vec2(0.,-1.)) + f(vec2(0.,1.))) * .125 + (f(vec2(-1.,-1.)) + f(vec2(1.,-1.)) + f(vec2(-1.,1.)) + f(vec2(1.,1.))) * .0625; gl_FragColor = vec4(texture2D(n, v).rgb + c * .75, 1.); }`);
  const out = mat({ s: tex(), g: tex(), m: tex(), res: { value: new Vector2() }, box: { value: new Vector4() }, boxOn: { value: 0 }, boxPx: { value: 0 }, scan: { value: 0 }, bloom: { value: .4 }, t: { value: 0 }, vig: { value: .6 }, con: { value: 1 }, pix: { value: 0 }, raw: { value: 0 }, f0: { value: tone("--f0") }, f1: { value: tone("--f1") }, f2: { value: tone("--f2") }, fade: { value: 1 } }, /* glsl */ `
    uniform sampler2D s, g, m; uniform vec2 res; uniform vec4 box; uniform float boxOn, boxPx, scan, bloom, t, vig, con, pix, fade, raw; uniform vec3 f0, f1, f2; ${IRON}
    vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){ vec2 u = pix > 1. ? (floor(v * res / pix) + .5) * pix / res : v, c = v - .5; float r = dot(c, c); vec3 col = texture2D(s, u).rgb + texture2D(g, u).rgb * bloom; col *= 1. - vig * smoothstep(.06, .6, r * 1.35); col = film(col * .95);
      // red light counts a little more, like a yellow filter on black and white film
      float l = pow(dot(col, vec3(.36, .56, .08)), 1. / 2.2); l = mix(l, l * l * (3. - 2. * l), con * .42); // the film stock: shadows, middle tones and light each have their own colour, set in global.css
      vec3 bw = l < .5 ? mix(f0 * smoothstep(0., .06, l + .03), f1, l * 2.) : mix(f1, f2, l * 2. - 1.);
      float n = h1(gl_FragCoord.xy + fract(t) * 511.) + h1(gl_FragCoord.xy + fract(t * 1.37) * 317. + 91.) - 1.; bw += n * mix(.03, .014, l);
      // inside the box: the machine view, resolving from big pixels
      if (boxOn > .5 && v.x > box.x && v.x < box.z && v.y > box.y && v.y < box.w) { vec2 w = v; if (boxPx > 1.) { vec2 o = (v - box.xy) * res; w = box.xy + (floor(o / boxPx) + .5) * boxPx / res; } vec3 k = texture2D(m, w).rgb; if (raw > .5) { float q = pow(dot(film(k), vec3(.4, .4, .2)), 1. / 2.2); k = iron(q * q * 1.15 + .02); } float e = (v.y - box.y) / (box.w - box.y) - scan; k += vec3(1., .72, .4) * (exp(-abs(e) * 90.) * .8 + exp(-max(e, 0.) * 9.) * .16 * step(0., e)) * step(.001, scan) * step(scan, .999); k += n * .02; bw = k; }
      gl_FragColor = vec4(bw * fade, 1.); }`);
  const see = (o: World, on: boolean) => { o.seen?.(on); o.scene.traverse((m: any) => { const u = m.userData; if (!u.seen) return; if (on) { u.real = m.material; m.material = u.seen; } else m.material = u.real; }); on ? o.camera.layers.enable(1) : o.camera.layers.disable(1); };
  let turn = 0; // on a slow machine shadows move every second frame
  const api = {
    gl, W: 0, H: 0, fade: 1, pix: 0, box: null as (Rect & { px: number; scan: number }) | null,
    resize(w: number, h: number) { api.W = w; api.H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); const x = Math.round(w * dpr), y = Math.round(h * dpr); for (const r of [A, B, S, M]) r.setSize(x, y); down.forEach((r, i) => r.setSize(Math.max(2, x >> (i + 1)), Math.max(2, y >> (i + 1)))); up.forEach((r, i) => r.setSize(Math.max(2, x >> (i + 1)), Math.max(2, y >> (i + 1)))); mix.uniforms.res.value.set(x, y); out.uniforms.res.value.set(x, y); },
    fit(o: World) { const c = o.camera as PerspectiveCamera; if (c.isPerspectiveCamera) c.aspect = api.W / api.H; o.resize?.(api.W, api.H); c.updateProjectionMatrix(); },
    quality(k: number) { dpr = Math.max(.55, dpr * k); api.resize(api.W, api.H); return dpr; }, get dpr() { return dpr; },
    /** builds every shader of a scene, both views, without blocking the page */
    async ready(o: World) { gl.setRenderTarget(A); const p = gl.compileAsync(o.scene, o.camera as Camera); gl.setRenderTarget(null); await p; see(o, true); gl.setRenderTarget(S); const s = gl.compileAsync(o.scene, o.camera as Camera); gl.setRenderTarget(null); see(o, false); await s; },
    warm(o: World) { gl.shadowMap.needsUpdate = true; gl.setRenderTarget(B); gl.render(o.scene, o.camera); gl.setRenderTarget(null); },
    draw(a: World, b: World | null, k: number, t: number) {
      const two = !!b && k > .001 && k < .999, one = b && k >= .999 ? b : a, sh = dpr > .8 || turn++ % 2 === 0; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = sh; gl.setRenderTarget(A); gl.render(two ? a.scene : one.scene, two ? a.camera : one.camera); let src = A.texture, e = one.exposure ?? 1;
      if (two) { gl.shadowMap.needsUpdate = sh; gl.setRenderTarget(B); gl.render(b!.scene, b!.camera); }
      const U = mix.uniforms; U.a.value = A.texture; U.b.value = two ? B.texture : A.texture; U.k.value = two ? k : 0; U.ea.value = two ? a.exposure ?? 1 : e; U.eb.value = b?.exposure ?? 1; if (two || e !== 1) { pass(mix, M); src = M.texture; }
      const O = out.uniforms, x = api.box; if (x && x.w > 2 && x.h > 2) { const top = k < .5 || !b ? a : b, X = Math.max(0, x.x), Y = Math.max(0, api.H - x.y - x.h); see(top, true); S.scissorTest = true; S.scissor.set(Math.floor(X * dpr), Math.floor(Y * dpr), Math.ceil(x.w * dpr) + 1, Math.ceil(x.h * dpr) + 1); gl.setRenderTarget(S); gl.shadowMap.needsUpdate = false; gl.render(top.scene, top.camera); see(top, false); O.box.value.set(x.x / api.W, 1 - (x.y + x.h) / api.H, (x.x + x.w) / api.W, 1 - x.y / api.H); O.raw.value = top.raw ? 1 : 0; O.boxPx.value = x.px * dpr; O.scan.value = x.scan; O.boxOn.value = 1; O.m.value = S.texture; } else O.boxOn.value = 0;
      let s = src, r = { width: A.width, height: A.height }; down.forEach((d, i) => { dn.uniforms.s.value = s; dn.uniforms.first.value = i ? 0 : 1; dn.uniforms.px.value.set(1 / r.width, 1 / r.height); pass(dn, d); s = d.texture; r = d; }); for (let i = 3; i >= 0; i--) { const f = i === 3 ? down[4] : up[i + 1]; upm.uniforms.s.value = f.texture; upm.uniforms.n.value = down[i].texture; upm.uniforms.px.value.set(1 / f.width, 1 / f.height); pass(upm, up[i]); }
      const m = (f: "bloom" | "vig" | "contrast", d: number) => two ? lerp(a[f] ?? d, b![f] ?? d, k) : one[f] ?? d; O.s.value = src; O.g.value = up[0].texture; O.bloom.value = m("bloom", .4); O.vig.value = m("vig", .6); O.con.value = m("contrast", 1); O.t.value = t % 10; O.fade.value = api.fade; O.pix.value = api.pix * dpr; O.res.value.set(A.width, A.height); pass(out, null);
    },
  };
  return api;
}
export type Stage = ReturnType<typeof createStage>;
const pv = new Vector3();
/** where a few points of the world land on the screen */
export function project(pts: Vector3[], cam: Camera, W: number, H: number, pad = 0): Rect | null { let x0 = 1e5, y0 = 1e5, x1 = -1e5, y1 = -1e5; for (const p of pts) { pv.copy(p).project(cam); if (pv.z > 1) return null; const x = (pv.x * .5 + .5) * W, y = (.5 - pv.y * .5) * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 }; }
export { Vector2, Vector3, Color }; export type { Object3D };
