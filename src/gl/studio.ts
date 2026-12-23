// The light tent the metal and glass sit in: a few large glowing panels, baked into an environment map.
import { BackSide, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, type WebGLRenderer } from "three";
export function studio(gl: WebGLRenderer, key: string, rim: string, floor: string, o: { key?: number; rim?: number; fill?: number } = {}) {
  const s = new Scene(), P = (w: number, h: number, c: string, k: number, x: number, y: number, z: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new Mesh(new SphereGeometry(30, 32, 16), new ShaderMaterial({ side: BackSide, uniforms: { a: { value: new Color(floor) }, b: { value: new Color(rim) }, f: { value: o.fill ?? .12 } }, vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }", fragmentShader: "varying vec3 p; uniform vec3 a,b; uniform float f; void main(){ gl_FragColor = vec4(mix(a, b, smoothstep(-.7,.9,p.y)) * f, 1.); }" })));
  P(7, 9, key, o.key ?? 7, -9, 9, 8); P(1.6, 14, rim, o.rim ?? 9, 11, 0, 1); P(12, 1.4, key, 3, 2, -8, 7); P(16, 5, rim, .9, 0, 12, -7); P(1.2, 10, key, 4, -11, -1, -6); P(5, 2.2, key, 5, 9, 6, -5); P(8, 1.1, rim, 4, 7, -7, -4);
  const g = new PMREMGenerator(gl), t = g.fromScene(s, .015).texture; g.dispose(); return t;
}
