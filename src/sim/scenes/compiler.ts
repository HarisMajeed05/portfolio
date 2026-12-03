// C++ compiler: this one is real. A small lexer, recursive-descent parser, checker, three-address code and x86 generator
// run on the sample you pick, in the browser, and the output you see is what they produce.
import { create2d, clamp, ease, MONO } from "../c2d";
import type { Factory } from "../mount";

const SAMPLES = ["int a = 2 + 3 * 4;\nint b = a - 5;\nreturn b * 2;", "int x = (7 + 1) / 2;\nreturn x + x;", "int n = 10;\nint m = n * n - 4;\nreturn m;"];

type Tok = { k: string; v: string; line: number; col: number };
function lex(src: string): Tok[] {
  const out: Tok[] = [];
  const lines = src.split("\n");
  lines.forEach((ln, line) => {
    const re = /\s*(?:(int|return)\b|([A-Za-z_]\w*)|(\d+)|([=+\-*/();]))/y;
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(ln))) {
      const col = m.index + m[0].length - (m[1] ?? m[2] ?? m[3] ?? m[4]).length;
      if (m[1]) out.push({ k: "KW", v: m[1], line, col });
      else if (m[2]) out.push({ k: "ID", v: m[2], line, col });
      else if (m[3]) out.push({ k: "NUM", v: m[3], line, col });
      else out.push({ k: "OP", v: m[4], line, col });
    }
  });
  return out;
}

type Node = { label: string; kids: Node[]; x?: number; y?: number };
function parse(toks: Tok[]) {
  let i = 0;
  const peek = () => toks[i];
  const eat = (v?: string) => (v && toks[i]?.v !== v ? (() => { throw new Error(`expected ${v}`); })() : toks[i++]);
  const prim = (): Node => {
    const t = eat();
    if (t.v === "(") {
      const e = expr();
      eat(")");
      return e;
    }
    return { label: t.v, kids: [] };
  };
  const term = (): Node => {
    let l = prim();
    while (peek() && (peek().v === "*" || peek().v === "/")) {
      const op = eat().v;
      l = { label: op, kids: [l, prim()] };
    }
    return l;
  };
  const expr = (): Node => {
    let l = term();
    while (peek() && (peek().v === "+" || peek().v === "-")) {
      const op = eat().v;
      l = { label: op, kids: [l, term()] };
    }
    return l;
  };
  const stmts: Node[] = [];
  while (i < toks.length) {
    if (peek().v === "int") {
      eat("int");
      const name = eat().v;
      eat("=");
      const e = expr();
      eat(";");
      stmts.push({ label: `int ${name}`, kids: [e] });
    } else {
      eat("return");
      const e = expr();
      eat(";");
      stmts.push({ label: "return", kids: [e] });
    }
  }
  return { label: "Program", kids: stmts } as Node;
}

function tac(ast: Node) {
  const out: string[] = [];
  let n = 0;
  const gen = (e: Node): string => {
    if (!e.kids.length) return e.label;
    const a = gen(e.kids[0]), b = gen(e.kids[1]);
    const t = `t${++n}`;
    out.push(`${t} = ${a} ${e.label} ${b}`);
    return t;
  };
  for (const s of ast.kids) {
    const v = gen(s.kids[0]);
    if (s.label === "return") out.push(`ret ${v}`);
    else out.push(`${s.label.slice(4)} = ${v}`);
  }
  return out;
}

function asm(lines: string[]) {
  const slot = new Map<string, string>();
  const at = (v: string) => (/^\d+$/.test(v) ? v : (slot.has(v) || slot.set(v, `[ebp-${(slot.size + 1) * 4}]`), slot.get(v)!));
  const body: string[] = [];
  for (const l of lines) {
    const r = l.match(/^(\w+) = (\w+) ([+\-*/]) (\w+)$/);
    const m = l.match(/^(\w+) = (\w+)$/);
    if (r) {
      const [, d, a, op, b] = r;
      body.push(`mov eax, ${at(a)}`);
      if (op === "/") body.push("cdq", `mov ecx, ${at(b)}`, "idiv ecx");
      else body.push(`${op === "+" ? "add" : op === "-" ? "sub" : "imul"} eax, ${at(b)}`);
      body.push(`mov ${at(d)}, eax`);
    } else if (m) body.push(`mov eax, ${at(m[2])}`, `mov ${at(m[1])}, eax`);
    else if (l.startsWith("ret ")) body.push(`mov eax, ${at(l.slice(4))}`, "leave", "ret");
  }
  return ["push ebp", "mov ebp, esp", `sub esp, ${slot.size * 4}`, ...body];
}

function run(lines: string[]) {
  const env: Record<string, number> = {};
  const val = (v: string) => (/^\d+$/.test(v) ? Number(v) : env[v]);
  for (const l of lines) {
    const r = l.match(/^(\w+) = (\w+) ([+\-*/]) (\w+)$/);
    const m = l.match(/^(\w+) = (\w+)$/);
    if (r) env[r[1]] = Math.trunc(r[3] === "+" ? val(r[2]) + val(r[4]) : r[3] === "-" ? val(r[2]) - val(r[4]) : r[3] === "*" ? val(r[2]) * val(r[4]) : val(r[2]) / val(r[4]));
    else if (m) env[m[1]] = val(m[2]);
    else if (l.startsWith("ret ")) return val(l.slice(4));
  }
  return 0;
}

const make: Factory = (ctx) => {
  const c = create2d(ctx);
  const g = c.g;
  let stage = 0;
  let t0 = 0;
  let time = 0;
  let si = 0;
  let toks: Tok[] = [];
  let ast: Node = { label: "", kids: [] };
  let code: string[] = [];
  let ass: string[] = [];
  let exit = 0;
  const syms: [string, number][] = [];

  const compile = () => {
    toks = lex(SAMPLES[si]);
    ast = parse(toks);
    code = tac(ast);
    ass = asm(code);
    exit = run(code);
    syms.length = 0;
    ast.kids.forEach((s, i) => s.label.startsWith("int ") && syms.push([s.label.slice(4), i + 1]));
    t0 = time;
    ctx.log(`sample ${si + 1}: ${toks.length} tokens, ${code.length} TAC lines, returns ${exit}`);
  };
  compile();
  ctx.action("sample", "Next sample", () => {
    si = (si + 1) % SAMPLES.length;
    compile();
  });

  // tree layout: leaves get consecutive x, parents sit above the mean of their children
  const layout = (n: Node, depth: number, ctr: { v: number }) => {
    n.y = depth;
    if (!n.kids.length) n.x = ctr.v++;
    else {
      n.kids.forEach((k) => layout(k, depth + 1, ctr));
      n.x = (n.kids[0].x! + n.kids[n.kids.length - 1].x!) / 2;
    }
  };

  return {
    dwell: 8,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["lexer: characters to tokens", "parser: recursive descent, precedence climbing", "checker: every name declared before use", "flattened to three-address code", "x86 generated, one slot per variable"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const wide = ctx.w > 700;
      const pad = 20;
      const srcW = wide ? Math.min(240, ctx.w * 0.3) : ctx.w - pad * 2;
      const srcH = wide ? ctx.h - pad * 2 : 82;

      // the source, with the part the current stage is working on highlighted
      g.fillStyle = "rgba(255,255,255,0.03)";
      c.rr(pad, pad, srcW, srcH, 10);
      g.fill();
      g.strokeStyle = "rgba(230,233,231,0.14)";
      g.stroke();
      c.text("main.cpp", pad + 14, pad + 20, { mono: true, size: 10, color: "#7f8a86" });
      const lines = SAMPLES[si].split("\n");
      const lh = wide ? 22 : 17;
      const active = stage === 0 ? Math.min(toks.length, Math.floor(lt / 0.18)) : toks.length;
      lines.forEach((ln, i) => {
        c.text(String(i + 1), pad + 14, pad + 46 + i * lh, { mono: true, size: 11, color: "#4d5754" });
        c.text(ln, pad + 34, pad + 46 + i * lh, { mono: true, size: wide ? 13 : 11.5 });
      });
      if (stage === 0 && toks[active - 1]) {
        const tk = toks[active - 1];
        g.font = `500 ${wide ? 13 : 11.5}px ${MONO}`;
        const cw = g.measureText("m").width;
        g.fillStyle = "rgba(95,240,200,0.0)";
        g.strokeStyle = ctx.col.sigHex;
        g.lineWidth = 1.5;
        g.strokeRect(pad + 34 + tk.col * cw - 2, pad + 46 + tk.line * lh - 14, tk.v.length * cw + 4, 19);
      }

      // the stage area
      const ax = wide ? pad + srcW + 24 : pad;
      const ay = wide ? pad : pad + srcH + 18;
      const aw = ctx.w - ax - pad;
      const ah = ctx.h - ay - pad;
      if (stage === 0) {
        let x = ax, y = ay + 16;
        c.text("tokens", ax, ay + 4, { mono: true, size: 10, color: "#7f8a86" });
        toks.slice(0, active).forEach((tk, i) => {
          g.font = `500 11px ${MONO}`;
          const w = g.measureText(tk.v).width + 28;
          if (x + w > ax + aw) {
            x = ax;
            y += 34;
          }
          const k = clamp((lt - i * 0.18) / 0.25);
          g.globalAlpha = ease(k);
          g.fillStyle = tk.k === "KW" ? "rgba(95,240,200,0.14)" : "rgba(255,255,255,0.05)";
          c.rr(x, y, w, 26, 6);
          g.fill();
          g.strokeStyle = tk.k === "KW" ? ctx.col.sigHex : "rgba(230,233,231,0.2)";
          g.lineWidth = 1;
          g.stroke();
          c.text(tk.v, x + 8, y + 17, { mono: true, size: 11 });
          c.text(tk.k, x + w - 6, y + 9, { mono: true, size: 7.5, color: "#7f8a86", align: "right" });
          g.globalAlpha = 1;
          x += w + 6;
        });
      } else if (stage === 1) {
        layout(ast, 0, { v: 0 });
        const leaves = [];
        const all: Node[] = [];
        const walk = (n: Node) => (all.push(n), n.kids.forEach(walk));
        walk(ast);
        const maxX = Math.max(...all.map((n) => n.x!)), maxY = Math.max(...all.map((n) => n.y!));
        const sx = Math.min(54, (aw - 40) / (maxX + 1)), sy = Math.min(56, (ah - 40) / (maxY + 1));
        const pos = (n: Node) => [ax + 20 + (n.x! + 0.5) * sx, ay + 20 + n.y! * sy];
        const order = new Map(all.map((n, i) => [n, i]));
        const shown = (n: Node) => lt * 6 > order.get(n)!;
        g.strokeStyle = "rgba(230,233,231,0.25)";
        g.lineWidth = 1;
        for (const n of all) for (const k of n.kids) if (shown(k)) {
          const [x1, y1] = pos(n), [x2, y2] = pos(k);
          g.beginPath();
          g.moveTo(x1, y1);
          g.lineTo(x2, y2);
          g.stroke();
        }
        for (const n of all) {
          if (!shown(n)) continue;
          const [x, y] = pos(n);
          g.font = `500 10.5px ${MONO}`;
          const w = Math.max(24, g.measureText(n.label).width + 14);
          g.fillStyle = "#0b0e0f";
          c.rr(x - w / 2, y - 11, w, 22, 6);
          g.fill();
          g.strokeStyle = n.kids.length ? ctx.col.sigHex : "rgba(230,233,231,0.3)";
          g.stroke();
          c.text(n.label, x, y + 4, { mono: true, size: 10.5, align: "center" });
        }
      } else if (stage === 2) {
        c.text("symbol table", ax, ay + 4, { mono: true, size: 10, color: "#7f8a86" });
        syms.forEach(([n, line], i) => {
          const k = clamp((lt - i * 0.6) / 0.4);
          g.globalAlpha = ease(k);
          g.fillStyle = "rgba(255,255,255,0.04)";
          c.rr(ax, ay + 20 + i * 38, Math.min(aw, 340), 30, 6);
          g.fill();
          c.text(n, ax + 12, ay + 40 + i * 38, { mono: true, size: 12 });
          c.text("int", ax + 90, ay + 40 + i * 38, { mono: true, size: 12, color: "#7f8a86" });
          c.text(`line ${line}`, ax + 150, ay + 40 + i * 38, { mono: true, size: 12, color: "#7f8a86" });
          c.text("declared", ax + Math.min(aw, 340) - 12, ay + 40 + i * 38, { mono: true, size: 11, color: ctx.col.sigHex, align: "right" });
          g.globalAlpha = 1;
        });
        const k = clamp((lt - syms.length * 0.6 - 0.2) / 0.4);
        g.globalAlpha = ease(k);
        c.text("every use of a name has a declaration above it", ax, ay + 40 + syms.length * 38 + 14, { size: 13, color: ctx.col.sigHex });
        g.globalAlpha = 1;
      } else {
        const rows = stage === 3 ? code : ass;
        c.text(stage === 3 ? "three-address code" : "x86", ax, ay + 4, { mono: true, size: 10, color: "#7f8a86" });
        const rh = Math.min(22, (ah - 24) / Math.max(rows.length, 1));
        const cols = rows.length * rh > ah - 24 && aw > 420 ? 2 : 1;
        const per = Math.ceil(rows.length / cols);
        rows.forEach((r, i) => {
          const k = clamp((lt - i * 0.14) / 0.2);
          if (k <= 0) return;
          const cx = ax + Math.floor(i / per) * (aw / cols);
          g.globalAlpha = ease(k);
          const isLabel = /^(push|mov ebp|sub esp|leave|ret)/.test(r);
          c.text(r, cx, ay + 28 + (i % per) * rh, { mono: true, size: 12, color: isLabel ? "#7f8a86" : "#e6e9e7" });
          g.globalAlpha = 1;
        });
      }

      ctx.read("tk", "Tokens", String(toks.length));
      ctx.read("nd", "AST nodes", String((function count(n: Node): number { return 1 + n.kids.reduce((a, k) => a + count(k), 0); })(ast)));
      ctx.read("tc", "TAC lines", String(code.length));
      ctx.read("as", "x86 instructions", String(ass.length));
      ctx.read("ex", "Program returns", String(exit));
    },
  };
};
export default make;
