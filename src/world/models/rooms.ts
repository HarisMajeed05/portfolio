// The six big rooms stay as they are. When you read their story, these extra pieces join in. All positions are metres in the room.
import { fill, greek, PAPER, say, U, type At, type Model } from "../pieces"; import { clamp, lerp, rnd } from "../util";
const { sin, cos, PI, floor, abs, min, max } = Math;
export const rooms: Record<string, Model> = {
  "hygiene-ai": (K) => {
    const X = 7.4, Y = .905, Z = 2.6, W = 1.9, D = .86, NX = K.small ? 19 : 38, NZ = K.small ? 9 : 17, B = K.box(NX * NZ + 24);
    return (b, t, T) => {
      if (b === 1) for (let i = 0; i < 12; i++) { const on = i % 4 === 0; B.put(i, X - .85 + i * .155, 2.62, .4, .09, on ? .34 : .16, .06, on ? 0 : 1); if (on) K.mark(["8:00, wipe", "12:00, wipe", "16:00, wipe"][i / 4], X - .85 + i * .155, 2.62, .4, .1, .34, 0, { pad: 5 }); }
      if (b === 2) { const k = min(4, T * 1.5), c: At[] = [[X - W / 2, Y, Z + D / 2], [X + W / 2, Y, Z + D / 2], [X + W / 2, Y, Z - D / 2], [X - W / 2, Y, Z - D / 2]]; c.forEach((p, i) => { if (k > i) B.put(i, p[0], p[1] + .07, p[2], .05, .14, .05, 0); if (k > i + .9) K.line([p, c[(i + 1) % 4]], { ink: true, w: 4 }); }); if (k >= 4) K.mark("zone: table, listens to hands", X, Y, Z, W, .1, D); }
      if (b === 3) { const u = T % 3; B.put(0, X - .62, Y + .3, Z - .1, .05, .5, .05, 7); for (let i = 0; i < 10; i++) B.put(1 + i, X - .62, Y + .09 + i * .046, Z - .1, .1, .036, .1, u > i * .1 ? 0 : 1); K.mark(u > 1 ? "one second, this is a touch" : "how long?", X - .62, Y + .3, Z - .1, .12, .5, .12); }
      if (b === 4) { const d = K.base?.lab?.heat, g = K.small ? 4 : 2; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const v = d ? clamp(d[min(33, j * g) * 76 + min(75, i * g)] * 1.2) : 0; if (v > .03) B.put(j * NX + i, X + ((i + .5) / NX - .5) * W, Y + v * .19, Z + ((j + .5) / NZ - .5) * D, (W / NX) * .8, v * .38, (D / NZ) * .8, v > .55 ? 0 : 5); } }
      if (b === 6) { const s = floor(T / 1.8) % 3; for (let i = 0; i < 3; i++) B.put(i, X - 1.35, 1.35 + i * .3, 2.2, .26, .24, .12, i === 2 - s ? 0 : 7); K.mark(["alert open", "acknowledged by a person", "closed by the cleaning"][s], X - 1.35, 1.35 + (2 - s) * .3, 2.2, .28, .26, .14); }
    };
  },
  "kitchen-edge": (K) => {
    const B = K.box(80), bx = 5.225, bz = 3.4;
    return (b, t, T) => {
      if (b === 2) { for (let i = 0; i < 4; i++) { const h = .1 + .16 * abs(sin(t * 2.1 + i * 1.3)); B.put(i, bx + (i - 1.5) * .11, 1.16 + h / 2, bz - .02, .08, h, .08, 0); } K.mark("4 small cores, no GPU", bx, 1.26, bz, .44, .26, .1); }
      if (b === 3) { const R: [string, number, number][] = [["gloves and sleeves", 1, 0], ["cap", 2, 0], ["washing", 4, 1]], now = floor(t * 1.2) % 8; for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const on = i % R[r][1] === R[r][2]; B.put(10 + r * 8 + i, 3.45 + i * .235, 2.62 - r * .25, 2.1, .2, .19, .1, on ? (i === now ? 0 : 1) : 7); if (i === 0) K.mark(R[r][0], 4.27, 2.62 - r * .25, 2.1, 1.84, .19, .1, { pad: 3, dim: r > 0 }); } }
      if (b === 5) for (let i = 0; i < 4; i++) { const f = U(T, .8 + i * .6, .8); B.put(40 + i, 3.55 + i * .5, lerp(2.5, 2.05, f * f), 2.1, .4, .26, .2, f > .5 ? 7 : 1, f * .3, 0, f * (i % 2 ? .5 : -.4)); if (f < .5 || i === 3) K.mark(["every few seconds", "8-bit weights", "tiny glove model", "looks of the shirt"][i], 3.55 + i * .5, lerp(2.5, 2.05, f * f), 2.1, .42, .28, .2, { pad: 3 }); }
      if (b === 6) { for (let s = 0; s < 2; s++) { const n = s ? 9.45 : 9.35; for (let i = 0; i < 10; i++) B.put(50 + s * 10 + i, 3.85 + s * .95, 1.72 + i * .105 - (1 - min(1, n - i)) * .05, 2, .5, .09 * clamp(n - i), .26, s ? 0 : 1); } K.mark("desktop GPU, 93.5%", 3.85, 2.2, 2, .52, 1.05, .28, { dim: true }); K.mark("TV box, 94.5%", 4.8, 2.2, 2, .52, 1.05, .28); }
    };
  },
  "football-analytics": (K) => {
    const B = K.box(70), S = .09, X = 8.9, Y = .57, Z = 4.15, P = (x: number, z: number, y = 0): At => [X + (x - 52.5) * S, Y + y, Z + (z - 34) * S];
    return (b, t, T) => {
      if (b === 1 || b === 3) { const a = sin(t * .5) * .55, c: At = [X, Y + 1.15, Z + 3.35], f = [[-.33, -.1], [.33, -.1], [.33, -.62], [-.33, -.62]].map(([dx, dy]): At => { const D = 9, dz = -cos(a), q = [sin(a) + dx * cos(a), dy - .12, dz + dx * sin(a)], k = min(D, (Y - c[1]) / min(-.02, q[1])); return [clamp(c[0] + q[0] * k, X - 4.7, X + 4.7), Y + .01, clamp(c[2] + q[2] * k, Z - 3.05, Z + 3.05)]; }); B.put(0, ...c, .2, .13, .26, 2, 0, -a); B.rod(1, [X, Y - .3, Z + 3.35], [X, Y + 1.08, Z + 3.35], .04, 7); f.forEach((p, i) => { K.line([c, p], { w: 1.4 }); K.line([p, f[(i + 1) % 4]], { ink: true, w: 3 }); }); K.mark("one camera, turning by itself", ...c, .24, .18, .28); if (b === 3) for (const k of [1 / 3, 2 / 3]) K.line([[lerp(f[0][0], f[1][0], k), f[0][1], lerp(f[0][2], f[1][2], k)], [lerp(f[3][0], f[2][0], k), f[0][1], lerp(f[3][2], f[2][2], k)]], { ink: true, w: 2.5, dash: true }); }
      if (b === 2) { const k = U(T, .4, 1.4), e = (1 - k) * .55, c = [P(0, 0), P(105, 0), P(105, 68), P(0, 68)].map((p, i): At => [p[0] + sin(i * 2 + 1) * e, p[1] + .012, p[2] + cos(i * 3) * e]); c.forEach((p, i) => { K.line([p, c[(i + 1) % 4]], { ink: true, w: 4 }); B.put(i, p[0], Y + .12, p[2], .09, .24, .09, 0); }); K.line([P(52.5, 0, .012), P(52.5, 68, .012)], { ink: true, w: 3 }); if (k > .9) K.mark("105 metres", X, Y + .03, Z + 3.06, 9.3, .1, 0, { pad: 5 }); }
      if (b === 6) { [["0.41 px", .41], ["0.33 m", .33], ["93%", .93]].forEach(([n, v], i) => { for (let k = 0; k < 10; k++) B.put(10 + i * 10 + k, X - 1.5 + i * 1.5, Y + .06 + k * .11, Z - 2.2, .5, .09, .3, k < (v as number) * 10 ? 0 : 1); K.mark(["camera error, " + n, "line error, " + n, "ball found, " + n][i], X - 1.5 + i * 1.5, Y + .55, Z - 2.2, .54, 1.1, .3, { dim: i === 1 }); }); }
    };
  },
  "taekwondo-analytics": (K) => {
    const B = K.box(60);
    return (b, _t, T) => {
      const m = K.base?.marks() ?? [], c = m.map((k) => { let a = 0, z = 0; k.pts.forEach((p) => { a += p.x; z += p.z; }); return [a / k.pts.length, z / k.pts.length]; });
      if (b === 1) c.forEach(([x, z], i) => { B.put(i, x, .065, z, .62, .03, .62, i ? 2 : 0); K.line(Array.from({ length: 25 }, (_, k): At => [x + cos(k / 24 * 2 * PI) * .48, .06, z + sin(k / 24 * 2 * PI) * .48]), { ink: !i, w: 3 }); });
      if (b === 3) { for (let i = 0; i < 20; i++) B.put(5 + i, 6.6, .1 + i * .1, 1.6, i % 5 ? .12 : .26, .03, .06, i % 5 ? 1 : 0); B.put(4, 6.75, 1.05, 1.6, .03, 2, .03, 7); K.mark("2 metres", 6.6, 2, 1.6, .3, .04, .06); }
      if (b === 4 && c.length > 1) { K.line([[c[0][0], .07, c[0][1]], [c[1][0], .07, c[1][1]]], { ink: true, w: 5 }); const d = Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]); K.mark(`${d.toFixed(1)} m apart`, (c[0][0] + c[1][0]) / 2, .08, (c[0][1] + c[1][1]) / 2, max(.2, d * .7), .05, .1); for (const [i, [x, z]] of c.entries()) B.put(i, x, .065, z, .12, .03, .12, i ? 2 : 0); }
      if (b === 5) { for (let i = 0; i < 30; i++) { const hot = [4, 5, 11, 12, 13, 21, 22, 27].includes(i), k = U(T, 1 + i * .02, .8); B.put(20 + i, 5.1 + (i - 14.5) * .115, hot ? 2.45 + k * .22 : 2.45, 1, .1, .26, .05, hot ? 0 : 7); } K.mark("highlight reel", 5.1, 2.66, 1, 3.4, .28, 0); }
    };
  },
  "multimodal-deepfake-detection": (K) => {
    const B = K.box(60), C = K.cards(3, 620, 300, 3, (g, i, W, H) => { fill(g, 0, 0, W, H, i ? PAPER : K.hex); if (!i) { say(g, "Fake", W / 2, 190, 130, "#fff8ec", "center"); return; } say(g, i === 1 ? "What looks wrong" : "Is that true?", 36, 72, 46); greek(g, 36, 112, 540, 5, 33, 13, "#6f645a", i); });
    return (b, t, T) => {
      if (b === 1) { C.put(0, 5.4, 2.35 + sin(t) * .02, 1.1, 1.1, .532, .04, 1, 0, .2); K.mark("why?", 5.4, 2.35, 1.1, 1.1, .53, 0); }
      if (b === 2) { for (let i = 0; i < 48; i++) { const q = i % 8, r = floor(i / 8), on = r > 3 && q > 1 && q < 6; B.put(i, 5.3 + q * .13, 2.75 - r * .15, 1.2, .11, .12, .04 + (on ? .16 * abs(sin(t * 1.5 + i)) : .02), on ? 0 : 7); } K.mark("where the picture was changed", 5.75, 2.37, 1.2, 1.05, .9, .1); }
      if (b === 3 || b === 4) { C.put(1, 5.62, 2.4, 1.1, 1.3, .63, .04, 1, 0, .18); K.line([[6.28, 2.35, 1.2], [6.95, 2, 1.1]], { ink: true, w: 2.5, dash: true }); if (b === 3) K.mark("in plain language", 5.62, 2.4, 1.1, 1.3, .64, 0); else { const n = min(4, floor(T * 1.4)); for (let i = 0; i < 5; i++) B.put(i, 5.08 + i * .27, 1.8, 1.15, .23, .16, .1, i < n ? 0 : 7); K.mark("how faithful is this?", 5.62, 1.8, 1.15, 1.4, .17, .1); } }
      if (b === 5) { B.put(0, 5.1, 1.2, .9, 1.05, 1.05, 1.05, 7); const s = .6 + sin(t * 1.4) * .01; B.put(1, 5.95, .98, 1.5, s, s, s, 0); K.mark("models of earlier work", 5.1, 1.2, .9, 1.1, 1.1, 1.05, { dim: true }); K.mark("mine, over 80% smaller", 5.95, .98, 1.5, .62, .62, .6); B.put(2, 5.1, .33, .9, 1.2, .66, 1.2, 3); B.put(3, 5.95, .33, 1.5, .75, .66, .75, 3); }
    };
  },
  "rice-grain-grading": (K) => {
    const G = K.ball(14), B = K.box(90), N = ["full", "broken", "rejected", "weak", "fatty"], L = [1, .52, .9, .8, 1], c = [0, 1, 7, 3, 6];
    return (b, t, T) => {
      const grain = (i: number, x: number, y: number, z: number, s: number, k: number, r = 0) => G.put(i, x, y, z, .27 * s, .95 * s * L[k], .23 * s, c[k], .1, t * .5 + i, r + .3);
      if (b === 1) for (let i = 0; i < 5; i++) { const x = 7.1 + i * .72; grain(i, x, 2.05 + sin(t + i) * .04, 3.6, .85, i); K.mark(N[i], x, 2.05, 3.6, .42, .9 * L[i], .2, { pad: 3 }); }
      if (b === 2) { grain(0, 8.5, 2, 4, 1.5, 0, sin(t * .4) * .2); const k = 1 + (1 - U(T, .4)) * .6; K.mark("one grain, cut out", 8.5, 2, 4, .95 * k, 1.5 * k, .3); }
      if (b === 3) { grain(0, 7.35, 2, 3.8, 1, 0); for (let i = 0; i < 72; i++) { const q = i % 12, r = floor(i / 12), v = rnd(i + floor(t * 1.2) * .001); B.put(i, 8.35 + q * .16, 1.55 + r * .17, 3.6, .13, .14, .04 + v * .3, v > .66 ? 0 : v > .33 ? 5 : 7); } K.line([[7.6, 2, 3.8], [8.25, 2, 3.65]], { ink: true, w: 2.5, dash: true }); K.mark("DINOv2-B features", 9.23, 1.97, 3.6, 1.95, 1.05, .2); }
      if (b === 5) { for (let i = 0; i < 3; i++) { grain(i, 7.6 + i * .95, 2.05, 3.7, 1 + i * .12, 0, i * .06); K.mark(`variety ${"ABC"[i]}`, 7.6 + i * .95, 2.05, 3.7, .5, 1.05 + i * .1, .2); } }
    };
  },
};
