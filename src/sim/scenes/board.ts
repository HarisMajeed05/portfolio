// Live whiteboard: three people on one board. Every shape is its own document, so edits to different shapes never conflict.
// Maya and Dev are scripted, you are real: press on the board and draw, it joins the same document list.
import { create2d, clamp, ease, hash, lerp, rgba } from "../c2d";
import type { Factory } from "../mount";

type Shape = { id: number; owner: number; kind: "rect" | "ellipse" | "stroke" | "note"; x: number; y: number; w: number; h: number; pts?: number[][]; v: number; born: number };
type Bot = { name: string; col: string; x: number; y: number; tx: number; ty: number; mode: "idle" | "draw" | "move"; t: number; shape?: Shape; ox: number; oy: number; dx: number; dy: number; wait: number };
type Packet = { a: number; b: number; k: number; label: string };

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  const cols = [ctx.col.sigHex, "#ff4d5e", "#ffb45c"];
  const names = ["you", "maya", "dev"];
  let shapes: Shape[] = [];
  let nextId = 1;
  let stage = 0;
  let t0 = 0;
  let time = 0;
  let stroke: number[][] | null = null;
  let wasDown = false;
  const packets: Packet[] = [];
  let conflicts = 0;
  const bots: Bot[] = [1, 2].map((o) => ({ name: names[o], col: cols[o], x: 0.3 + o * 0.3, y: 0.3, tx: 0.5, ty: 0.5, mode: "idle", t: 0, ox: 0, oy: 0, dx: 0, dy: 0, wait: o * 0.7 }));

  const board = () => {
    const stripH = Math.min(120, ctx.h * 0.24);
    return { x: 14, y: 14, w: ctx.w - 28, h: ctx.h - stripH - 34, sy: ctx.h - stripH - 8, sh: stripH };
  };
  const send = (owner: number, label: string) => {
    packets.push({ a: owner, b: 3, k: 0, label });
    for (const o of [0, 1, 2]) if (o !== owner) packets.push({ a: 3, b: o, k: -0.3, label });
  };
  const seed = () => {
    shapes = [
      { id: nextId++, owner: 1, kind: "rect", x: 0.08, y: 0.16, w: 0.22, h: 0.2, v: 1, born: 0 },
      { id: nextId++, owner: 2, kind: "ellipse", x: 0.4, y: 0.2, w: 0.2, h: 0.24, v: 1, born: 0 },
      { id: nextId++, owner: 1, kind: "note", x: 0.7, y: 0.14, w: 0.2, h: 0.2, v: 1, born: 0 },
    ];
  };
  seed();

  ctx.action("clear", "Clear board", () => {
    shapes = [];
    ctx.log("board cleared, every document deleted");
  });

  const pick = (b: Bot, force?: "draw" | "move") => {
    const mode = force ?? (shapes.length > 3 && hash(time * 7 + b.x) < 0.4 ? "move" : "draw");
    b.t = 0;
    b.mode = mode;
    if (mode === "draw") {
      const kinds: Shape["kind"][] = ["rect", "ellipse", "stroke", "note"];
      const kind = kinds[Math.floor(hash(time * 3 + nextId) * 4)];
      const w = 0.12 + hash(nextId + 2) * 0.16, h = 0.12 + hash(nextId + 5) * 0.14;
      const x = 0.05 + hash(nextId + 8) * (0.9 - w), y = 0.08 + hash(nextId + 11) * (0.84 - h);
      b.shape = { id: nextId++, owner: b === bots[0] ? 1 : 2, kind, x, y, w, h, v: 1, born: time, pts: kind === "stroke" ? Array.from({ length: 24 }, (_, i) => [x + (i / 23) * w, y + h / 2 + Math.sin(i * 0.6 + nextId) * h * 0.45]) : undefined };
      b.tx = x;
      b.ty = y;
    } else {
      const s = shapes[Math.floor(hash(time * 5 + b.y) * shapes.length)];
      b.shape = s;
      b.ox = s?.x ?? 0.5;
      b.oy = s?.y ?? 0.5;
      b.dx = (hash(time + 1) - 0.5) * 0.3;
      b.dy = (hash(time + 2) - 0.5) * 0.25;
      b.tx = s ? s.x + s.w / 2 : 0.5;
      b.ty = s ? s.y + s.h / 2 : 0.5;
    }
  };

  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["join room, JWT checked on the handshake", "everyone draws, each shape is one document", "FastAPI WebSocket fans each change out", "two edits at once, different objects, no conflict"][i]);
      if (i === 3) {
        bots.forEach((b) => b.mode === "idle" && pick(b, "move"));
        conflicts = 0;
      }
    },
    update(dt, t) {
      time = t;
      const B = board();
      c.clear();

      // the board surface with a dot grid
      g.fillStyle = "rgba(28,17,48,0.8)";
      c.rr(B.x, B.y, B.w, B.h, 10);
      g.fill();
      g.save();
      c.rr(B.x, B.y, B.w, B.h, 10);
      g.clip();
      g.fillStyle = "rgba(255,247,239,0.12)";
      for (let x = B.x + 14; x < B.x + B.w; x += 22) for (let y = B.y + 14; y < B.y + B.h; y += 22) g.fillRect(x, y, 1.4, 1.4);

      const P = (nx: number, ny: number) => [B.x + nx * B.w, B.y + ny * B.h];

      // your own drawing
      const p = ctx.pointer;
      const inside = p.x > B.x && p.x < B.x + B.w && p.y > B.y && p.y < B.y + B.h;
      if (p.down && inside && !wasDown && stage >= 1) stroke = [];
      if (stroke && p.down) {
        const nx = (p.x - B.x) / B.w, ny = (p.y - B.y) / B.h;
        const last = stroke[stroke.length - 1];
        if (!last || Math.hypot(last[0] - nx, last[1] - ny) > 0.004) stroke.push([nx, ny]);
      }
      if (stroke && !p.down) {
        if (stroke.length > 3) {
          const xs = stroke.map((s) => s[0]), ys = stroke.map((s) => s[1]);
          const s: Shape = { id: nextId++, owner: 0, kind: "stroke", x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), pts: stroke, v: 1, born: t };
          shapes.push(s);
          send(0, "+stroke");
          ctx.log(`you  +stroke#${s.id}  (${stroke.length} points)`);
        }
        stroke = null;
      }
      wasDown = p.down;

      // bots
      bots.forEach((b, bi) => {
        if (stage === 0) {
          b.mode = "idle";
          b.x = lerp(b.x, 0.3 + bi * 0.35 + Math.sin(t * 0.8 + bi) * 0.04, 0.05);
          b.y = lerp(b.y, 0.5 + Math.cos(t * 0.7 + bi) * 0.1, 0.05);
          return;
        }
        if (b.mode === "idle") {
          b.wait -= dt;
          b.x = lerp(b.x, b.x + Math.sin(t + bi) * 0.01, 0.1);
          if (b.wait <= 0) pick(b);
          return;
        }
        b.t += dt;
        b.x = lerp(b.x, b.tx, 0.12);
        b.y = lerp(b.y, b.ty, 0.12);
        if (b.mode === "draw" && b.shape) {
          const k = clamp((b.t - 0.5) / 1.3);
          const s = b.shape;
          b.tx = s.x + s.w * k;
          b.ty = s.y + s.h * (s.kind === "stroke" ? 0.5 : k);
          if (k >= 1) {
            shapes.push(s);
            send(bi + 1, `+${s.kind}`);
            ctx.log(`${b.name}  +${s.kind}#${s.id}`);
            b.mode = "idle";
            b.wait = 0.5 + hash(t) * 1.2;
          }
        } else if (b.mode === "move" && b.shape) {
          const s = b.shape;
          const k = clamp(b.t / 1.4);
          s.x = clamp(b.ox + b.dx * ease(k), 0.02, 0.95 - s.w);
          s.y = clamp(b.oy + b.dy * ease(k), 0.04, 0.92 - s.h);
          b.tx = s.x + s.w / 2;
          b.ty = s.y + s.h / 2;
          if (Math.floor(b.t * 8) !== Math.floor((b.t - dt) * 8)) packets.push({ a: bi + 1, b: 3, k: 0, label: "move" });
          if (k >= 1) {
            s.v++;
            ctx.log(`${b.name}  move#${s.id} -> v${s.v}`);
            b.mode = "idle";
            b.wait = 0.4 + hash(t) * 1;
          }
        }
      });
      if (stage === 3) {
        const m = bots.filter((b) => b.mode === "move" && b.shape).map((b) => b.shape!.id);
        if (m.length === 2 && m[0] !== m[1] && Math.floor(t * 2) % 5 === 0) conflicts = Math.max(conflicts, 0);
        if (m.length === 2 && m[0] === m[1]) bots[1].mode = "idle";
        if (m.length === 2 && m[0] !== m[1] && time - t0 > 1 && Math.floor(t * 3) !== Math.floor((t - dt) * 3) && hash(Math.floor(t * 3)) > 0.5) conflicts++;
      }

      // shapes
      for (const s of shapes) {
        const [x, y] = P(s.x, s.y);
        const w = s.w * B.w, h = s.h * B.h;
        const col = cols[s.owner];
        const age = clamp((t - s.born) / 0.4);
        g.globalAlpha = s.born === 0 ? 1 : ease(age);
        g.lineWidth = 2;
        g.strokeStyle = col;
        if (s.kind === "rect") {
          g.fillStyle = rgba(col, 0.08);
          c.rr(x, y, w, h, 6);
          g.fill();
          g.stroke();
        } else if (s.kind === "ellipse") {
          g.fillStyle = rgba(col, 0.08);
          g.beginPath();
          g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
          g.fill();
          g.stroke();
        } else if (s.kind === "note") {
          g.fillStyle = rgba(col, 0.9);
          c.rr(x, y, w, h, 3);
          g.fill();
          g.fillStyle = "rgba(255,247,239,0.14)";
          for (let k = 0; k < 3; k++) g.fillRect(x + 10, y + 16 + k * 12, w - 20 - k * 14, 3);
        } else if (s.pts) {
          g.beginPath();
          s.pts.forEach((q, i) => {
            const [qx, qy] = P(q[0] + (s.x - Math.min(...s.pts!.map((z) => z[0]))) * 0, q[1]);
            i ? g.lineTo(qx, qy) : g.moveTo(qx, qy);
          });
          g.stroke();
        }
        if (stage >= 3 && s.kind !== "stroke") c.text(`#${s.id} v${s.v}`, x + 4, y - 4, { mono: true, size: 9, color: col });
        g.globalAlpha = 1;
      }
      // shapes being drawn by bots
      for (const b of bots) {
        if (b.mode === "draw" && b.shape && b.t > 0.5) {
          const s = b.shape;
          const k = clamp((b.t - 0.5) / 1.3);
          const [x, y] = P(s.x, s.y);
          g.strokeStyle = b.col;
          g.setLineDash([5, 4]);
          g.lineWidth = 1.5;
          g.strokeRect(x, y, s.w * B.w * k, s.h * B.h * (s.kind === "stroke" ? 1 : k));
          g.setLineDash([]);
        }
      }
      if (stroke && stroke.length > 1) {
        g.strokeStyle = cols[0];
        g.lineWidth = 2;
        g.beginPath();
        stroke.forEach((q, i) => {
          const [qx, qy] = P(q[0], q[1]);
          i ? g.lineTo(qx, qy) : g.moveTo(qx, qy);
        });
        g.stroke();
      }

      // cursors with name tags
      const cursor = (x: number, y: number, col: string, name: string) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 11, y + 5);
        g.lineTo(x + 5, y + 11);
        g.closePath();
        g.fill();
        c.tag(name, x + 10, y + 24, col, "#13082a");
      };
      for (const b of bots) {
        const [x, y] = P(b.x, b.y);
        cursor(x, y, b.col, b.name);
      }
      if (inside && p.inside) cursor(p.x, p.y, cols[0], "you");
      if (stage >= 1 && shapes.length < 5 && !p.down && !stroke) c.text("press and drag here to draw", B.x + B.w / 2, B.y + B.h - 14, { mono: true, size: 10, color: "#b9a9c9", align: "center" });
      g.restore();

      // the wire: three clients and the server
      const cy = B.sy + B.sh / 2;
      const nodes = [
        { x: B.x + 50, y: cy },
        { x: ctx.w - 90, y: B.sy + B.sh * 0.28 },
        { x: ctx.w - 90, y: B.sy + B.sh * 0.76 },
        { x: ctx.w / 2, y: cy },
      ];
      g.strokeStyle = "rgba(255,247,239,0.18)";
      g.lineWidth = 1;
      for (const o of [0, 1, 2]) {
        g.beginPath();
        g.moveTo(nodes[o].x, nodes[o].y);
        g.lineTo(nodes[3].x, nodes[3].y);
        g.stroke();
      }
      nodes.forEach((n, i) => {
        const w = i === 3 ? 124 : 56;
        g.fillStyle = "#13082a";
        c.rr(n.x - w / 2, n.y - 13, w, 26, 6);
        g.fill();
        g.strokeStyle = i === 3 ? ctx.col.sigHex : cols[i];
        g.stroke();
        c.text(i === 3 ? "FastAPI /ws" : names[i], n.x, n.y + 4, { mono: true, size: 10, align: "center", color: i === 3 ? "#f3efe8" : cols[i] });
      });
      for (let i = packets.length - 1; i >= 0; i--) {
        const pk = packets[i];
        pk.k += dt * 2.2;
        if (pk.k >= 1) {
          packets.splice(i, 1);
          continue;
        }
        if (pk.k < 0) continue;
        const A = nodes[pk.a], Bn = nodes[pk.b];
        g.fillStyle = pk.a === 3 ? "#f3efe8" : cols[pk.a];
        g.beginPath();
        g.arc(lerp(A.x, Bn.x, pk.k), lerp(A.y, Bn.y, pk.k), 3.2, 0, 7);
        g.fill();
      }
      if (packets.length > 60) packets.length = 30;

      ctx.read("u", "People in room", "3");
      ctx.read("d", "Documents", String(shapes.length));
      ctx.read("v", "Edits applied", String(shapes.reduce((a, s) => a + s.v, 0)));
      if (stage === 3) ctx.read("c", "Conflicts", "0", undefined);
      if (stage === 3) ctx.read("p", "Parallel edits seen", String(conflicts));
      if (stage === 0) ctx.read("j", "Handshake", "JWT ok");
    },
  };
};
export default make;
