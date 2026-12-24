// Every surface of the gallery. Light is not calculated here, it was path traced in Blender and arrives as pictures.
// Only the people are lit live, and their shadows are taken out of the baked sunlight.
import { Color, DataTexture, DoubleSide, Matrix4, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import type { Head } from "./util";
const none = new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); none.needsUpdate = true; const black = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
/** shared by everything. see: how far the machine view has spread from its origin */
export const G = { stone: { value: none as Texture }, t: { value: 0 }, see: { value: -1 }, eye0: { value: new Vector3() }, clipY: { value: -1e3 }, px: { value: new Vector2(1, 1) }, mirror: { value: black as Texture }, mirM: { value: new Matrix4() }, mir: { value: 0 }, grade: { value: 1 }, torch: { value: new Vector4(0, 0, 0, 0) }, pulse: { value: new Vector4(0, 0, 0, -1) } };
/** the light of one room, for the people in it */
export type Lamp = { sun: { value: Vector3 }; sunC: { value: Vector3 }; up: { value: Vector3 }; down: { value: Vector3 }; shT: { value: Texture | null }; shM: { value: Matrix4 }; shK: { value: number }; open: { value: number }; tone: { value: Color } };
export const lamp = (h: Head, up: number[], down: number[], tone: Color): Lamp => ({ tone: { value: tone }, sun: { value: new Vector3(...(h.sun ?? [0, 1, 0])) }, sunC: { value: new Vector3(...(h.sunc ?? [0, 0, 0])) }, up: { value: new Vector3(...up) }, down: { value: new Vector3(...down) }, shT: { value: null }, shM: { value: new Matrix4() }, shK: { value: 0 }, open: { value: 1 } });
export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow shT; uniform mat4 shM; uniform float shK;
float shade(vec3 p, vec3 n){ if (shK < .5) return 1.; vec4 q = shM * vec4(p + n * .025, 1.); vec3 c = q.xyz / q.w; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. || c.z > 1.) return 1.; float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283, s = 0.; float cs = cos(a), sn = sin(a);
  for (int i = 0; i < 9; i++) { float r = sqrt((float(i) + .5) / 9.) * .0026, f = float(i) * 2.39996; vec2 o = vec2(cos(f), sin(f)) * r; s += textureLod(shT, vec3(c.xy + mat2(cs, sn, -sn, cs) * o, c.z - .0012), 0.); } return s / 9.; }`;
/** the picture look and the machine view, the last step of every surface */
export const END = /* glsl */ `
uniform float see, t, grade, open; uniform vec3 eye0, tone; uniform vec4 pulse;
float h13(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float grid(vec2 p, float s){ vec2 g = abs(fract(p / s - .5) - .5) * s, w = fwidth(p) * .8 + 1e-5; vec2 l = 1. - smoothstep(w * .6, w * 1.6, g); return max(l.x, l.y); }
/* a room is built like a 3D print: layer on layer, and every layer from one side to the other. head is the hot line where it is printing */
float head = 0.; void build(vec3 w){ if (open >= 1.) return; float row = floor(w.y / .13), k = (open * 11. - .4 - w.y) / 2.2, x = clamp((w.x - cameraPosition.x) / 22. + .5, 0., 1.), a = mod(row, 2.) < 1. ? x : 1. - x; k = clamp(k, 0., 1.) * 1.08; if (a > k) discard; head = smoothstep(.05, 0., k - a) * step(k, 1.04); }
/* c: the photo, w: where it is, n: its normal, lum: light on it, who: 0 building, 1 something the camera notices */
vec4 finish(vec3 c, vec3 w, vec3 n, float lum, float who){
  float pr = pulse.w - distance(w, pulse.xyz) - .16 * sin(w.x * 2.1 + w.y * 1.7), pk0 = pulse.w > 0. ? smoothstep(0., .05, pr) * (1. - smoothstep(.35, 1.9, pr)) * (1. - smoothstep(9., 13., pulse.w)) : 0.;
  if (see > 0. || pk0 > 0.) { float d = distance(w, eye0), k = see > 0. ? smoothstep(0., .9, see - d - .35 * sin(w.x * 2.1 + w.y * 1.7)) : 0., rim = see > 0. ? smoothstep(0., .5, see - d) * (1. - smoothstep(.5, 1.6, see - d)) : 0.; k = max(k, pk0 * .85); rim += pk0 * (1. - smoothstep(.0, .16, pr)) * .9;
    vec3 a = abs(n); vec2 q = a.y > .6 ? w.xz : a.x > .6 ? w.zy : w.xy; float l = grid(q, .5) * .28 + grid(q, 2.) * .5; vec3 b = mix(pow(tone, vec3(1.3)) * .06, pow(tone, vec3(1.3)) * .55, clamp(lum * .62, 0., 1.)) + mix(tone * 1.5, vec3(1.), .5) * (l * .26 + smoothstep(.35, 1.1, length(fwidth(n))) * .8);
    vec3 f = mix(mix(tone, vec3(.8), .7), vec3(1.5), clamp(lum, 0., 1.)); b = who > 1.5 ? c : mix(b, f, who); c = mix(c, b, k) + mix(tone * 1.6, vec3(1.), .5) * rim * .9; }
  c = mix(c, tone * 1.7, head); return vec4(c, 1.); }`;
const TAIL = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb += (h13(gl_FragCoord.xy + fract(t) * 61.) - .5) * .022;";
/** concrete, plaster and steel with baked light */
export function room(h: Head, L: Texture, S: Texture | null, lp: Lamp, small: boolean) {
  const spots = { value: Array.from({ length: 8 }, () => new Vector4(0, -9, 0, 0)) };
  const m = new ShaderMaterial({ defines: small ? {} : { MIRROR: 1 }, uniforms: { ...G, ...lp, L: { value: L }, S: { value: S ?? black }, range: { value: h.range }, sunk: { value: new Vector3(...(h.sunk ?? [0, 0, 0])) }, sc: { value: 1 / h.scale }, spots, gain: { value: 1 }, night: { value: 0 } },
    vertexShader: /* glsl */ `attribute vec4 nk, tint; uniform float sc; varying vec3 w, n, p0; varying vec2 u; varying vec4 k; void main(){ vec3 p = position * sc; p0 = p; n = nk.xyz / 127.; u = uv; k = tint; vec4 q = modelMatrix * vec4(p, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec3 w, n, p0; varying vec2 u; varying vec4 k; uniform sampler2D L, S, stone, mirror; uniform mat4 mirM; uniform vec3 sunk; uniform float range, clipY, mir, gain; uniform vec4 spots[8], torch; uniform float night;
      ${SHADOW} ${END}
      vec3 rock(vec3 p, vec3 n){ vec3 a = pow(abs(n), vec3(6.)); a /= a.x + a.y + a.z; vec3 c = vec3(0.); if (a.x > .01) c += texture2D(stone, p.zy * .25).rgb * a.x; if (a.y > .01) c += texture2D(stone, p.xz * .25).rgb * a.y; if (a.z > .01) c += texture2D(stone, p.xy * .25).rgb * a.z; return c * 2.; }
      void main(){ if (w.y < clipY) discard; build(w); vec3 N = normalize(n), l = texture2D(L, u).rgb; l = l * l * range * gain; float metal = step(.5, k.a), tx = (k.a - metal * .5) / .45;
        vec3 sun = texture2D(S, u).r * sunk * gain; float s = 1.; if (shK > .5) s = shade(w, N); l -= sun * (1. - s); l = max(l, vec3(0.));
        float ao = 1.; for (int i = 0; i < 8; i++) { vec4 b = spots[i]; if (b.w <= 0.) continue; vec3 d = b.xyz - w; float r2 = dot(d, d); ao *= 1. - clamp(max(dot(N, d) / sqrt(r2), 0.) * b.w * b.w / r2, 0., .8); } l *= mix(1., ao, .85);
        { float co = max(l.b - l.r * .96, 0.); l += vec3(.7, .22, -.3) * co; } // the baked sky is a cold blue, my rooms are not
        // at night the cold sky light turns plum, and the pointer is a torch
        if (night > .5) { float dk = 1. - smoothstep(.03, .5, dot(l, vec3(.333))); l = mix(l, vec3(dot(l, vec3(.3, .4, .3))) * vec3(1.12, .5, .74), dk); } if (torch.w > .001) { vec3 td = torch.xyz - w; float t2 = dot(td, td); l += vec3(1., .74, .46) * torch.w * (max(dot(N, td) / sqrt(t2), 0.) * .85 + .15) / (.35 + t2 * t2 * .22); }
        vec3 det = rock(p0, N), al = k.rgb * k.rgb * mix(vec3(1.), det, .62 * tx + .06), c = al * l; float lum = dot(l, vec3(.3, .5, .2)); vec3 v = normalize(w - cameraPosition);
        if (metal > .5) { vec3 r = reflect(v, N); float e = smoothstep(-.5, .9, r.y) * .8 + .5 * smoothstep(.75, .95, r.y) + .35 * smoothstep(.6, 1., abs(r.x)); c = vec3(.62, .64, .66) * e * (lum * .7 + .12); }
        #ifdef MIRROR
        if (mir > .5 && N.y > .9 && p0.y < .02) { float f = pow(1. - max(dot(-v, N), 0.), 4.), g = dot(det, vec3(.333)); vec4 h = mirM * vec4(w, 1.); vec2 q = h.xy / h.w, j = (vec2(h13(w.xz * 91.), h13(w.zx * 73.)) - .5) * .004 + (g - 1.) * vec2(.02, .05); vec3 r = vec3(0.); for (int i = 0; i < 5; i++) r += textureLod(mirror, q + j + vec2(0., (float(i) - 2.) * .006 * (1. + distance(w, cameraPosition) * .04)), 0.).rgb; c = mix(c, r * .2, clamp((.03 + .8 * f) * smoothstep(.7, 1.12, g + .1), 0., .75)); }
        #endif
        gl_FragColor = finish(c, w, N, lum, 0.); ${TAIL} }` });
  return m;
}
const LIT = /* glsl */ `uniform vec3 sun, sunC, up, down; vec3 lit(vec3 w, vec3 n, out float s){ float d = dot(n, sun); s = d > 0. ? shade(w, n) : 0.; return mix(down, up, n.y * .5 + .5) + sunC * max(d, 0.) * s; }`;
/** a person built from thin slabs. The body moves through the slabs, like a scan that never stops */
export function slab(lp: Lamp, color: Color = lp.tone.value, o: { pitch?: number; duty?: number; who?: number } = {}) {
  return new ShaderMaterial({ side: DoubleSide, alphaToCoverage: true, uniforms: { ...G, ...lp, col: { value: color }, pitch: { value: o.pitch ?? .021 }, duty: { value: o.duty ?? .68 }, who: { value: o.who ?? 1 } },
    vertexShader: /* glsl */ `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 w, n; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 q = modelMatrix * vec4(transformed, 1.); w = q.xyz; n = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec3 w, n; uniform vec3 col; uniform float pitch, duty, who, clipY; ${SHADOW} ${END} ${LIT}
      void main(){ if (w.y < clipY) discard; build(w); float y = w.y / pitch, f = fract(y), fw = fwidth(y), a = smoothstep(0., fw, f) * (1. - smoothstep(duty, duty + fw, f)), far = smoothstep(.3, .62, fw); a = mix(a, 1., far); if (a < .02) discard;
        vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.); vec3 E = normalize(vec3(N.x, N.y * .12, N.z)); if (N.y > .8) E = vec3(0., 1., 0.); float s; vec3 l = lit(w, E, s); float edge = mix(1., .82 + .3 * smoothstep(0., duty, f), 1. - far); vec3 v = normalize(cameraPosition - w), hv = normalize(v + sun);
        vec3 c = col * l * edge * mix(1., duty * .95, far); c += sunC * s * pow(max(dot(E, hv), 0.), 38.) * .06; c += mix(down, up, .6) * pow(1. - max(dot(E, v), 0.), 4.) * .05; if (!gl_FrontFacing) c *= .22;
        gl_FragColor = finish(c, w, E, dot(l, vec3(.3, .5, .2)) * (gl_FrontFacing ? 1. : .3), who); gl_FragColor.a = a; ${TAIL} }` });
}
/** solid small things: players, grains, prints, water. Works for instances too */
export function solid(lp: Lamp, o: { color?: Color; who?: number; pars?: string; vpars?: string; vert?: string; frag?: string; uniforms?: Record<string, any>; transparent?: boolean; packed?: number; double?: boolean } = {}) {
  return new ShaderMaterial({ transparent: !!o.transparent, depthWrite: !o.transparent, side: o.double ? DoubleSide : 0, uniforms: { ...G, ...lp, col: { value: o.color ?? new Color(.7, .67, .62) }, who: { value: o.who ?? 0 }, ...(o.uniforms ?? {}) },
    vertexShader: /* glsl */ `${o.packed ? "attribute vec4 nk;" : ""} varying vec3 w, n, ic; varying vec2 u; uniform float t; ${o.vpars ?? ""} void main(){ vec3 p = position${o.packed ? ` * ${(1 / o.packed).toFixed(9)}` : ""}, m = ${o.packed ? "nk.xyz / 127." : "normal"}; ic = vec3(1.); ${o.packed ? "u = vec2(0.);" : "u = uv;"}
      #ifdef USE_INSTANCING
      mat4 M = modelMatrix * instanceMatrix;
      #else
      mat4 M = modelMatrix;
      #endif
      #ifdef USE_INSTANCING_COLOR
      ic = instanceColor;
      #endif
      ${o.vert ?? ""} vec4 q = M * vec4(p, 1.); w = q.xyz; n = mat3(M) * m; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec3 w, n, ic; varying vec2 u; uniform vec3 col; uniform float who, clipY; ${SHADOW} ${END} ${LIT} ${o.pars ?? ""}
      void main(){ if (w.y < clipY) discard; build(w); vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.); float s, a = 1., wh = who; vec3 l = lit(w, N, s), c = col * ic * l; ${o.frag ?? ""} gl_FragColor = finish(c, w, N, dot(l, vec3(.3, .5, .2)), wh); gl_FragColor.a = a; ${TAIL} }` });
}
