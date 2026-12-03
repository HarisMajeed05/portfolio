// DOS shell, chess and mini Excel. The shell runs real commands on an in-memory file tree, the chess board plays
// out a scripted game that ends in checkmate, and the sheet really evaluates SUM, AVG and COUNT over ranges.
import { create2d, clamp, ease, lerp, rgba } from "../c2d";
import type { Factory } from "../mount";

type Dir = { [k: string]: Dir | null };
const SCRIPT = ["dir", "cd games", "dir", "cd ..", "mkdir notes", "dir"];
const GLYPH: Record<string, string> = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙", k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const START = ["rnbqkbnr", "pppppppp", "........", "........", "........", "........", "PPPPPPPP", "RNBQKBNR"];
// Scholar's mate: e4 e5, Qh5 Nc6, Bc4 Nf6, Qxf7 mate. Each move is [fromFile, fromRank, toFile, toRank].
const MOVES: [string, string][] = [["e2", "e4"], ["e7", "e5"], ["d1", "h5"], ["b8", "c6"], ["f1", "c4"], ["g8", "f6"], ["h5", "f7"]];
const sq = (s: string) => [s.charCodeAt(0) - 97, 8 - Number(s[1])];

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  let stage = 0, t0 = 0, time = 0;
  let a2 = 5;
  const tree: Dir = { games: { "chess.exe": null, "mine.exe": null }, docs: {}, "readme.txt": null };
  const board = START.map((r) => r.split(""));
  let moveIx = 0;
  let undone = 0;
  let cmdIx = 0;
  const out: string[] = [];
  let cwd: Dir = tree;
  let path = "C:\\";

  const reset = () => {
    START.forEach((r, i) => r.split("").forEach((p, j) => (board[i][j] = p)));
    moveIx = 0;
    undone = 0;
    out.length = 0;
    cmdIx = 0;
    cwd = tree;
    path = "C:\\";
    delete tree.notes;
  };
  ctx.action("undo", "Undo move", () => {
    if (stage === 1 && moveIx > 0) {
      moveIx--;
      replay(moveIx);
      undone++;
      ctx.log("undo: board restored one move back", true);
    }
  });
  const replay = (n: number) => {
    START.forEach((r, i) => r.split("").forEach((p, j) => (board[i][j] = p)));
    for (let i = 0; i < n; i++) {
      const [f, to] = MOVES[i];
      const [fx, fy] = sq(f), [tx, ty] = sq(to);
      board[ty][tx] = board[fy][fx];
      board[fy][fx] = ".";
    }
  };
  const run = (cmd: string) => {
    out.push(`${path}> ${cmd}`);
    const [name, arg] = cmd.split(" ");
    if (name === "dir") Object.keys(cwd).forEach((k) => out.push(`  ${cwd[k] ? "<DIR>" : "     "}  ${k}`));
    if (name === "cd") {
      if (arg === "..") {
        cwd = tree;
        path = "C:\\";
      } else if (cwd[arg]) {
        cwd = cwd[arg]!;
        path = `C:\\${arg}\\`;
      }
    }
    if (name === "mkdir") cwd[arg] = {};
    while (out.length > 12) out.shift();
  };
  // the sheet: column A holds numbers, B and C hold formulas
  const sheetVals = () => [3, a2, 8, 2];
  const formulas = [
    ["=SUM(A1:A4)", (v: number[]) => v.reduce((a, b) => a + b, 0)],
    ["=AVG(A1:A4)", (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length],
    ["=COUNT(A1:A4)", (v: number[]) => v.length],
  ] as const;

  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      reset();
      if (i === 1) replay(0);
      ctx.log(["dir, cd, mkdir on an in-memory tree", "check, checkmate and undo", "cells link to cells, ranges recalculate"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const pad = 20;
      if (stage === 0) {
        const n = Math.min(SCRIPT.length, Math.floor(lt / 1.3));
        while (cmdIx < n) run(SCRIPT[cmdIx++]);
        g.fillStyle = "#050707";
        c.rr(pad, pad, ctx.w - pad * 2, ctx.h - pad * 2, 10);
        g.fill();
        g.strokeStyle = "rgba(230,233,231,0.14)";
        g.stroke();
        c.text("DOS shell  v1.0", pad + 14, pad + 22, { mono: true, size: 10, color: "#7f8a86" });
        out.forEach((l, i) => c.text(l, pad + 14, pad + 48 + i * 17, { mono: true, size: 12, color: l.includes(">") ? ctx.col.sigHex : "#e6e9e7" }));
        const typing = cmdIx < SCRIPT.length ? SCRIPT[cmdIx].slice(0, Math.ceil(clamp((lt - cmdIx * 1.3) / 0.9) * SCRIPT[cmdIx].length)) : "";
        c.text(`${path}> ${typing}${Math.floor(t * 2) % 2 ? "_" : ""}`, pad + 14, pad + 48 + out.length * 17, { mono: true, size: 12, color: ctx.col.sigHex });
        ctx.read("cw", "Directory", path);
        ctx.read("en", "Entries here", String(Object.keys(cwd).length));
      } else if (stage === 1) {
        const target = Math.min(MOVES.length, Math.floor(lt / 1.1));
        if (moveIx < target && undone === 0 || (moveIx < target && lt < 9)) {
          while (moveIx < target) {
            const [f, to] = MOVES[moveIx];
            const [fx, fy] = sq(f), [tx, ty] = sq(to);
            const cap = board[ty][tx] !== ".";
            board[ty][tx] = board[fy][fx];
            board[fy][fx] = ".";
            ctx.log(`${f} ${cap ? "x" : "-"} ${to}${moveIx === MOVES.length - 1 ? "  checkmate" : ""}`, moveIx === MOVES.length - 1);
            moveIx++;
          }
        }
        const size = Math.min(ctx.h - pad * 2, ctx.w - pad * 2 - (ctx.w > 640 ? 200 : 0));
        const bx = ctx.w > 640 ? pad + 10 : (ctx.w - size) / 2, by = (ctx.h - size) / 2;
        const cell = size / 8;
        for (let r = 0; r < 8; r++)
          for (let f = 0; f < 8; f++) {
            g.fillStyle = (r + f) % 2 ? "rgba(95,240,200,0.12)" : "rgba(230,233,231,0.07)";
            g.fillRect(bx + f * cell, by + r * cell, cell, cell);
            const p = board[r][f];
            if (p !== ".") c.text(GLYPH[p], bx + f * cell + cell / 2, by + r * cell + cell * 0.76, { size: cell * 0.78, align: "center", color: p === p.toUpperCase() ? "#e6e9e7" : "#9aa5a1" });
          }
        g.strokeStyle = "rgba(230,233,231,0.2)";
        g.strokeRect(bx, by, size, size);
        if (moveIx === MOVES.length) {
          const [kx, ky] = sq("e8");
          c.bracket(bx + kx * cell, by + ky * cell, cell, cell, ctx.col.warnHex, 8, 2);
          c.tag("CHECKMATE", bx + 6, by + 22, ctx.col.warnHex, "#1a0600");
        }
        ctx.read("mv", "Moves played", String(moveIx));
        ctx.read("st", "State", moveIx === MOVES.length ? "checkmate" : "playing", undefined, moveIx === MOVES.length);
        ctx.read("un", "Undos", String(undone));
      } else {
        if (lt > 1.5) a2 = 5 + Math.floor((lt - 1.5) / 1.4) % 7;
        const vals = sheetVals();
        const cw = Math.min(120, (ctx.w - pad * 2 - 40) / 3), ch = 34;
        const gx = pad + 40, gy = pad + 40;
        ["A", "B", "C"].forEach((h, i) => c.text(h, gx + i * cw + cw / 2, gy - 8, { mono: true, size: 11, color: "#7f8a86", align: "center" }));
        for (let r = 0; r < 4; r++) {
          c.text(String(r + 1), gx - 16, gy + r * ch + 22, { mono: true, size: 11, color: "#7f8a86", align: "center" });
          for (let col = 0; col < 3; col++) {
            const x = gx + col * cw, y = gy + r * ch;
            const hot = col === 0 && r === 1;
            g.fillStyle = hot ? "rgba(95,240,200,0.16)" : "rgba(255,255,255,0.03)";
            g.fillRect(x, y, cw - 2, ch - 2);
            g.strokeStyle = hot ? ctx.col.sigHex : "rgba(230,233,231,0.12)";
            g.strokeRect(x + 0.5, y + 0.5, cw - 3, ch - 3);
            if (col === 0) c.text(String(vals[r]), x + cw - 12, y + 22, { mono: true, size: 13, align: "right" });
            else if (r === 0) {
              const f = formulas[col === 1 ? 0 : 1];
              const v = f[1](vals);
              c.text(String(Number.isInteger(v) ? v : v.toFixed(2)), x + cw - 12, y + 22, { mono: true, size: 13, align: "right", color: ctx.col.sigHex });
            } else if (r === 1 && col === 1) c.text(formulas[0][0], x + 10, y + 22, { mono: true, size: 10, color: "#7f8a86" });
            else if (r === 1 && col === 2) c.text(formulas[1][0], x + 10, y + 22, { mono: true, size: 10, color: "#7f8a86" });
            else if (r === 2 && col === 1) c.text(formulas[2][0], x + 10, y + 22, { mono: true, size: 10, color: "#7f8a86" });
            else if (r === 3 && col === 1) c.text(String(formulas[2][1](vals)), x + cw - 12, y + 22, { mono: true, size: 13, align: "right", color: ctx.col.sigHex });
          }
        }
        // the dependency line from A2 to the formula cells
        g.strokeStyle = rgba(ctx.col.sigHex, 0.6);
        g.setLineDash([3, 3]);
        g.beginPath();
        g.moveTo(gx + cw - 6, gy + ch * 1.5);
        g.bezierCurveTo(gx + cw + 30, gy + ch * 1.5, gx + cw + 30, gy + ch * 0.5, gx + cw * 1 + 6, gy + ch * 0.5);
        g.stroke();
        g.setLineDash([]);
        c.text("A2 changes, every formula that reads A1:A4 recalculates", gx, gy + ch * 4 + 24, { mono: true, size: 10.5, color: "#7f8a86" });
        ctx.read("a2", "A2", String(a2));
        ctx.read("sum", "SUM(A1:A4)", String(vals.reduce((a, b) => a + b, 0)));
        ctx.read("avg", "AVG(A1:A4)", (vals.reduce((a, b) => a + b, 0) / 4).toFixed(2));
        ctx.read("cnt", "COUNT(A1:A4)", "4");
      }
    },
  };
};
export default make;
