// Four small process simulations that share one canvas helper: photo selection, file organising,
// role-gated requests (the Airbnb clone) and the USB kernel module. Which one runs comes from the scene id.
import { create2d, clamp, ease, hash, inOut, lerp, rgba } from "../c2d";
import type { C2D } from "../c2d";
import type { Ctx, Factory, SimScene } from "../mount";

const MUTE = "#7f8a86";

// ---------- photos ----------
// 12 shots in four scenes, two exact copies. Sharpness and exposure are fixed numbers so the choice is stable.
const PHOTOS = [
  { g: 0, sharp: 0.42, exp: 0.7, face: 1, sha: "a91f", dupOf: -1 },
  { g: 0, sharp: 0.42, exp: 0.7, face: 1, sha: "a91f", dupOf: 0 },
  { g: 0, sharp: 0.91, exp: 0.82, face: 2, sha: "3c0e", dupOf: -1 },
  { g: 0, sharp: 0.66, exp: 0.55, face: 1, sha: "77d2", dupOf: -1 },
  { g: 1, sharp: 0.58, exp: 0.62, face: 0, sha: "e14b", dupOf: -1 },
  { g: 1, sharp: 0.88, exp: 0.78, face: 0, sha: "09ac", dupOf: -1 },
  { g: 1, sharp: 0.88, exp: 0.78, face: 0, sha: "09ac", dupOf: 5 },
  { g: 2, sharp: 0.52, exp: 0.9, face: 3, sha: "be58", dupOf: -1 },
  { g: 2, sharp: 0.84, exp: 0.74, face: 3, sha: "4d71", dupOf: -1 },
  { g: 3, sharp: 0.7, exp: 0.5, face: 0, sha: "f620", dupOf: -1 },
  { g: 3, sharp: 0.35, exp: 0.6, face: 0, sha: "12ce", dupOf: -1 },
  { g: 3, sharp: 0.8, exp: 0.86, face: 0, sha: "c3a9", dupOf: -1 },
];
const GROUPS = ["A", "B", "C", "D"];
const score = (p: (typeof PHOTOS)[number]) => p.sharp * 0.55 + p.exp * 0.25 + Math.min(1, p.face / 3) * 0.2;
const best = GROUPS.map((_, gi) => PHOTOS.map((p, i) => ({ p, i })).filter((o) => o.p.g === gi).sort((a, b) => score(b.p) - score(a.p))[0].i);

function photos(ctx: Ctx, c: C2D): SimScene {
  const g = c.g;
  let stage = 0, t0 = 0, time = 0;
  const thumb = (x: number, y: number, w: number, h: number, i: number, ghost = false) => {
    const p = PHOTOS[i];
    g.save();
    c.rr(x, y, w, h, 6);
    g.clip();
    const hue = [200, 28, 150, 330][p.g];
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, `hsl(${hue} 35% ${24 + p.exp * 22}%)`);
    grad.addColorStop(1, `hsl(${hue + 20} 30% ${12 + p.exp * 14}%)`);
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
    g.fillStyle = `hsla(${hue + 40} 60% 70% / 0.9)`;
    g.beginPath();
    g.arc(x + w * (0.3 + (i % 3) * 0.12), y + h * 0.35, h * 0.12, 0, 7);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x + w * 0.4, y + h * 0.6);
    g.lineTo(x + w * 0.7, y + h * 0.8);
    g.lineTo(x + w, y + h * 0.55);
    g.lineTo(x + w, y + h);
    g.fill();
    // soft shots get a blur veil
    if (p.sharp < 0.6) {
      g.fillStyle = `rgba(11,14,15,${(0.6 - p.sharp) * 1.3})`;
      g.fillRect(x, y, w, h);
    }
    g.restore();
    g.strokeStyle = ghost ? "rgba(230,233,231,0.12)" : "rgba(230,233,231,0.22)";
    c.rr(x, y, w, h, 6);
    g.stroke();
  };
  const grid = (w: number, h: number) => {
    const cols = ctx.w > 640 ? 6 : 4;
    const rows = Math.ceil(12 / cols);
    const area = { x: 20, y: 44, w: ctx.w > 640 ? ctx.w * 0.64 - 20 : ctx.w - 40, h: ctx.h - 64 };
    const cw = (area.w - (cols - 1) * 10) / cols;
    const ch = Math.min(cw * 0.78, (area.h - (rows - 1) * 34) / rows - 20);
    return { cols, cw, ch, area, pos: (i: number) => ({ x: area.x + (i % cols) * (cw + 10), y: area.y + Math.floor(i / cols) * (ch + 34) }) };
  };
  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["SHA-256 for exact copies, pHash for near ones", "grouped by look, gated by EXIF time", "OpenCV: sharpness, exposure, faces", "best of each group copied out, originals kept"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const G = grid(ctx.w, ctx.h);
      const move = stage >= 1 ? ease(stage === 1 ? lt / 1.4 : 1) : 0;
      // grouped layout: one column band per scene
      const gp = (i: number) => {
        const gi = PHOTOS[i].g;
        const idx = PHOTOS.slice(0, i).filter((p) => p.g === gi).length;
        const gx = G.area.x + gi * ((G.area.w / 4) + 2);
        return { x: gx + (idx % 2) * (G.cw * 0.5 + 6) * 0.9, y: G.area.y + 18 + Math.floor(idx / 2) * (G.ch * 0.62 + 10) };
      };
      c.text(stage === 0 ? "incoming folder" : "groups, one scene each", 20, 28, { mono: true, size: 10, color: MUTE });
      PHOTOS.forEach((p, i) => {
        const a = G.pos(i), b = gp(i);
        const sc = lerp(1, 0.62, move);
        let x = lerp(a.x, b.x, move), y = lerp(a.y, b.y, move);
        const w = G.cw * sc, h = G.ch * sc;
        let ghost = false;
        if (stage === 3) {
          const isBest = best.includes(i);
          const k = ease(clamp((lt - 0.4 - best.indexOf(i) * 0.5) / 0.9));
          if (isBest) {
            const ox = ctx.w > 640 ? ctx.w * 0.7 : G.area.x + (best.indexOf(i) % 4) * (G.cw * 0.7 + 6);
            const oy = ctx.w > 640 ? 70 + best.indexOf(i) * (G.ch * 0.7 + 8) : ctx.h - G.ch * 0.8 - 12;
            ghost = k > 0.05;
            thumb(lerp(x, ox, k), lerp(y, oy, k), w * 1.1, h * 1.1, i);
            thumb(x, y, w, h, i, true);
            return;
          }
          g.globalAlpha = 0.45;
        }
        thumb(x, y, w, h, i, ghost);
        g.globalAlpha = 1;
        if (stage === 0) {
          const k = clamp((lt - i * 0.28) / 0.4);
          c.text(p.sha + "…", x, y + h + 12, { mono: true, size: 9.5, color: ctx.col.sigHex });
          if (p.dupOf >= 0 && lt > 4) c.tag("same SHA-256", x, y + 12, ctx.col.warnHex, "#1a0600");
          if (k > 0 && ctx.w > 640) c.text(`pHash ${(hash(i) * 5 | 0) + 1} bits apart`, x, y + h + 24, { mono: true, size: 8.5, color: MUTE });
        }
        if (stage === 2) {
          const k = ease(clamp((lt - i * 0.18) / 0.5));
          const s = score(p);
          g.fillStyle = "rgba(230,233,231,0.1)";
          g.fillRect(x, y + h + 5, w, 4);
          g.fillStyle = best.includes(i) && lt > 4 ? ctx.col.sigHex : "#9aa5a1";
          g.fillRect(x, y + h + 5, w * s * k, 4);
          c.text((s * k).toFixed(2), x + w, y + h + 20, { mono: true, size: 9, color: "#e6e9e7", align: "right" });
          if (best.includes(i) && lt > 4) c.bracket(x - 3, y - 3, w + 6, h + 6, ctx.col.sigHex, 6);
        }
        if (stage === 1) {
          const gi = p.g;
          if (i === PHOTOS.findIndex((q) => q.g === gi)) c.text(`Group ${GROUPS[gi]}`, gp(i).x, G.area.y + 6, { mono: true, size: 10, color: ctx.col.sigHex });
        }
      });
      if (stage === 3) {
        const ox = ctx.w > 640 ? ctx.w * 0.7 - 10 : G.area.x;
        g.strokeStyle = ctx.col.sigHex;
        g.setLineDash([4, 4]);
        if (ctx.w > 640) g.strokeRect(ox, 40, ctx.w - ox - 18, ctx.h - 58);
        g.setLineDash([]);
        if (ctx.w > 640) c.text("best_of/", ox + 12, 58, { mono: true, size: 10.5, color: ctx.col.sigHex });
      }
      if (stage === 0) ctx.read("dup", "Exact copies found", String(lt > 4 ? 2 : 0), undefined, lt > 4);
      ctx.read("ph", "Photos", "12");
      if (stage >= 1) ctx.read("gr", "Groups", "4");
      if (stage >= 2) ctx.read("sc", "Best scores", best.map((i) => score(PHOTOS[i]).toFixed(2)).join(" "));
      if (stage === 3) ctx.read("cp", "Copied out", String(Math.min(4, Math.floor((lt - 0.4) / 0.5 + 1))));
    },
  };
}

// ---------- files ----------
const FILES: [string, string, string][] = [
  ["IMG_2031.jpg", "2026-03-14_beach-sunset.jpg", "Images/Travel"],
  ["scan0004.pdf", "2026-02_electricity-bill.pdf", "Documents/Bills"],
  ["Invoice final FINAL (2).pdf", "2026-04_invoice-acme.pdf", "Documents/Invoices"],
  ["Screenshot 2026-05-01.png", "2026-05-01_dashboard-bug.png", "Images/Screens"],
  ["report v3 new.docx", "q2_report.docx", "Work/Reports"],
  ["WhatsApp Image.jpeg", "2026-05-09_whiteboard-photo.jpeg", "Images/Work"],
];
function files(ctx: Ctx, c: C2D): SimScene {
  const g = c.g;
  let stage = 0, t0 = 0, time = 0, applied = true;
  ctx.action("undo", "Apply / Undo", () => {
    applied = !applied;
    ctx.log(applied ? "apply: files moved, log written" : "undo: every file back where it was", !applied);
  });
  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      applied = true;
      ctx.log(["watcher sees new files in Downloads/", "each file gets a name and a place in the approved tree", "dry run is the default, nothing moves", "apply, and undo if needed. nothing is deleted"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const wide = ctx.w > 640;
      const rh = Math.min(46, (ctx.h - 90) / FILES.length);
      const lx = 20, ly = 50, lw = wide ? ctx.w * 0.42 : ctx.w - 40;
      c.text("Downloads/", lx, 32, { mono: true, size: 10.5, color: MUTE });
      FILES.forEach(([old, nw, dir], i) => {
        const k = ease(clamp((lt - (stage === 0 ? i * 0.55 : 0)) / 0.5));
        const y = ly + i * rh;
        const moveK = stage === 3 && applied ? ease(clamp((lt - 0.4 - i * 0.35) / 0.8)) : 0;
        g.globalAlpha = k * (1 - moveK * 0.85);
        g.fillStyle = "rgba(255,255,255,0.04)";
        c.rr(lx + (1 - k) * -30, y, lw, rh - 6, 7);
        g.fill();
        c.text(stage >= 2 ? nw : old, lx + 14 + (1 - k) * -30, y + (rh - 6) / 2 + 4, { mono: true, size: wide ? 11.5 : 10.5, color: stage >= 2 ? ctx.col.sigHex : "#e6e9e7" });
        g.globalAlpha = 1;
        if (stage === 1 && wide) {
          const pk = ease(clamp((lt - i * 0.45) / 0.6));
          c.text(`-> ${nw}`, lx + lw + 18, y + (rh - 6) / 2 + 4, { mono: true, size: 11, color: "#e6e9e7" });
          c.tag(dir, lx + lw + 18, y + 12 + 2, ctx.col.sigHex);
          g.globalAlpha = 1 - pk;
          g.fillStyle = "#0b0e0f";
          g.fillRect(lx + lw + 10, y, ctx.w, rh);
          g.globalAlpha = 1;
        }
      });
      // the approved tree on the right
      if (wide && stage !== 1) {
        const tx = lx + lw + 40;
        const dirs = Array.from(new Set(FILES.map((f) => f[2])));
        c.text("approved folders", tx, 32, { mono: true, size: 10.5, color: MUTE });
        dirs.forEach((d, i) => {
          const y = ly + i * 40;
          g.strokeStyle = "rgba(230,233,231,0.18)";
          c.rr(tx, y, ctx.w - tx - 20, 32, 7);
          g.stroke();
          c.text(d + "/", tx + 12, y + 20, { mono: true, size: 11.5 });
          if (stage === 3 && applied) {
            const n = FILES.filter((f, k) => f[2] === d && lt > 0.4 + k * 0.35 + 0.5).length;
            for (let k = 0; k < n; k++) c.tag("file", ctx.w - 20 - 46 - k * 52, y + 24, ctx.col.sigHex);
          }
        });
      }
      if (stage === 2) {
        c.tag("DRY RUN  nothing moved  plan.csv", lx, ctx.h - 18, ctx.col.sigHex);
      }
      if (stage === 3) c.tag(applied ? "APPLIED  move.log written" : "UNDONE  originals restored", lx, ctx.h - 18, applied ? ctx.col.sigHex : ctx.col.warnHex, applied ? "#06120e" : "#1a0600");
      ctx.read("f", "Files seen", String(stage === 0 ? Math.min(FILES.length, Math.floor(lt / 0.55) + 1) : FILES.length));
      ctx.read("m", "Mode", stage < 3 ? "dry run" : applied ? "apply" : "undone", undefined, stage === 3 && !applied);
      ctx.read("d", "Deleted", "0");
    },
  };
}

// ---------- shop (role-gated requests) ----------
const ROLE_REQ: Record<number, [string, string, number][]> = {
  0: [["POST", "/auth/login", 200]],
  1: [["GET", "/listings", 200], ["POST", "/bookings", 201], ["POST", "/listings", 403], ["GET", "/admin/users", 403]],
  2: [["POST", "/listings", 201], ["PUT", "/listings/own", 200], ["PUT", "/listings/other", 403], ["GET", "/bookings/mine", 200]],
  3: [["GET", "/admin/users", 200], ["DELETE", "/listings/:id", 200], ["GET", "/admin/stats", 200], ["PUT", "/users/:id/role", 200]],
};
function shop(ctx: Ctx, c: C2D): SimScene {
  const g = c.g;
  let stage = 0, t0 = 0, time = 0;
  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      ctx.log(["login: bcrypt compare, JWT returned", "guest token: browse and book", "host token: manage own listings only", "admin token: users, listings, stats"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      c.clear();
      const pad = 24;
      const lanes = [pad + 70, ctx.w * 0.5, ctx.w - pad - 80];
      const names = ["Browser", "Express API", "MongoDB"];
      const top = 40;
      lanes.forEach((x, i) => {
        g.strokeStyle = "rgba(230,233,231,0.18)";
        g.setLineDash([3, 4]);
        g.beginPath();
        g.moveTo(x, top + 26);
        g.lineTo(x, ctx.h - 20);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = "#0b0e0f";
        c.rr(x - 54, top, 108, 26, 6);
        g.fill();
        g.strokeStyle = i === 1 ? ctx.col.sigHex : "rgba(230,233,231,0.3)";
        g.stroke();
        c.text(names[i], x, top + 17, { mono: true, size: 10.5, align: "center" });
      });
      const role = ["no token", "guest", "host", "admin"][stage];
      const reqs = ROLE_REQ[stage];
      const per = 1.9;
      const rowH = Math.min(58, (ctx.h - top - 60) / 4);
      reqs.forEach(([m, path, code], i) => {
        const y = top + 50 + i * rowH;
        const k = clamp((lt - i * per) / per);
        if (k <= 0) return;
        const ok = code < 400;
        // request to the API
        const k1 = ease(clamp(k / 0.35));
        g.strokeStyle = "#e6e9e7";
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(lanes[0], y);
        g.lineTo(lerp(lanes[0], lanes[1], k1), y);
        g.stroke();
        c.text(`${m} ${path}`, (lanes[0] + lanes[1]) / 2, y - 6, { mono: true, size: 10.5, align: "center" });
        if (k > 0.35 && ok && m !== "POST" || (k > 0.35 && ok)) {
          // the data call, only when allowed
          const k2 = ease(clamp((k - 0.35) / 0.25));
          g.strokeStyle = ctx.col.sigHex;
          g.beginPath();
          g.moveTo(lanes[1], y + 10);
          g.lineTo(lerp(lanes[1], lanes[2], k2), y + 10);
          g.stroke();
          if (stage > 0) c.text("query", (lanes[1] + lanes[2]) / 2, y + 4, { mono: true, size: 9.5, color: MUTE, align: "center" });
        }
        if (k > 0.65) {
          const k3 = ease(clamp((k - 0.65) / 0.3));
          const col = ok ? ctx.col.sigHex : ctx.col.warnHex;
          g.strokeStyle = col;
          g.setLineDash([4, 3]);
          g.beginPath();
          g.moveTo(lanes[1], y + 24);
          g.lineTo(lerp(lanes[1], lanes[0], k3), y + 24);
          g.stroke();
          g.setLineDash([]);
          c.tag(`${code} ${code === 403 ? "Forbidden" : code === 201 ? "Created" : "OK"}`, (lanes[0] + lanes[1]) / 2 - 30, y + 38, col, ok ? "#06120e" : "#1a0600");
        }
      });
      // the JWT, three parts
      if (stage >= 0) {
        const jx = pad, jy = ctx.h - 22;
        const parts = ["header", "claims: role=" + (stage ? role : "?"), "signature"];
        let x = jx;
        parts.forEach((p, i) => {
          g.font = `500 9.5px "JetBrains Mono Variable", monospace`;
          const w = g.measureText(p).width + 14;
          g.fillStyle = rgba(i === 1 ? ctx.col.sigHex : "#e6e9e7", i === 1 ? 0.18 : 0.07);
          c.rr(x, jy - 16, w, 20, 5);
          g.fill();
          c.text(p, x + 7, jy - 2, { mono: true, size: 9.5, color: i === 1 ? ctx.col.sigHex : "#e6e9e7" });
          x += w + 4;
        });
      }
      const shown = Math.min(reqs.length, Math.floor(lt / per) + 1);
      ctx.read("ro", "Token role", role);
      ctx.read("rq", "Requests", String(shown));
      ctx.read("ok", "Allowed", String(reqs.slice(0, shown).filter((r) => r[2] < 400).length));
      ctx.read("no", "Blocked (403)", String(reqs.slice(0, shown).filter((r) => r[2] === 403).length), undefined, reqs.slice(0, shown).some((r) => r[2] === 403));
    },
  };
}

// ---------- usb ----------
function usb(ctx: Ctx, c: C2D): SimScene {
  const g = c.g;
  let stage = 0, t0 = 0, time = 0;
  let plugged = false;
  let k = 0;
  const lines = ["#!/bin/sh", "# called by the kernel module", 'if [ "$1" = "add" ]; then', "  chmod 755 /srv/private", "else", "  chmod 000 /srv/private", "fi"];
  ctx.action("plug", "Plug / unplug", () => {
    plugged = !plugged;
    ctx.log(plugged ? "USB_DEVICE_ADD -> notifier fired" : "USB_DEVICE_REMOVE -> notifier fired", !plugged);
  });
  return {
    dwell: 9,
    resize: () => c.resize(),
    stage(i) {
      stage = i;
      t0 = time;
      plugged = i > 0;
      ctx.log(["a device arrives on the bus", "usb_register_notify callback runs in the kernel", "call_usermodehelper starts the script in user space", "access to /srv/private follows the device"][i]);
    },
    update(dt, t) {
      time = t;
      const lt = t - t0;
      k = lerp(k, plugged ? 1 : 0, 1 - Math.exp(-dt * 5));
      c.clear();
      const pad = 24;
      const W = ctx.w - pad * 2;
      const band = (y: number, h: number, name: string, on: boolean) => {
        g.fillStyle = on ? "rgba(95,240,200,0.06)" : "rgba(255,255,255,0.025)";
        c.rr(pad, y, W, h, 10);
        g.fill();
        g.strokeStyle = on ? ctx.col.sigHex : "rgba(230,233,231,0.14)";
        g.stroke();
        c.text(name, pad + 14, y + 20, { mono: true, size: 10, color: on ? ctx.col.sigHex : MUTE });
      };
      const bh = (ctx.h - 50) / 3 - 10;
      const ys = [pad, pad + bh + 10, pad + (bh + 10) * 2];
      band(ys[2], bh, "HARDWARE", stage === 0);
      band(ys[1], bh, "KERNEL  (usb_notifier module)", stage === 1);
      band(ys[0], bh, "USER SPACE", stage >= 2);

      // the port and device
      const px = pad + 70, py = ys[2] + bh / 2 + 6;
      g.fillStyle = "#2a3231";
      c.rr(px, py - 12, 50, 24, 4);
      g.fill();
      g.fillStyle = "#0b0e0f";
      g.fillRect(px + 8, py - 5, 34, 10);
      const dx = lerp(px - 120, px + 12, ease(k));
      g.fillStyle = plugged ? "#cdd4d1" : "#7f8a86";
      c.rr(dx, py - 8, 70, 16, 3);
      g.fill();
      g.fillStyle = "#3c4644";
      c.rr(dx + 70, py - 11, 60, 22, 5);
      g.fill();
      c.text("usb stick", dx + 100, py + 4, { mono: true, size: 9, align: "center" });

      // the kernel callback
      const cx = ctx.w / 2 - 40;
      g.fillStyle = "#0b0e0f";
      c.rr(cx, ys[1] + 30, 220, bh - 44, 8);
      g.fill();
      g.strokeStyle = "rgba(230,233,231,0.2)";
      g.stroke();
      c.text("usb_notify(action, dev)", cx + 12, ys[1] + 52, { mono: true, size: 11 });
      c.text(plugged ? "case USB_DEVICE_ADD" : "case USB_DEVICE_REMOVE", cx + 12, ys[1] + 70, { mono: true, size: 10, color: plugged ? ctx.col.sigHex : ctx.col.warnHex });

      // the pulse that travels up through the layers
      const pulse = stage === 0 ? clamp(lt / 3) : stage === 1 ? 0.35 + clamp(lt / 3) * 0.3 : 0.7 + clamp(lt / 3) * 0.3;
      if (stage < 3 || lt < 4) {
        g.strokeStyle = ctx.col.sigHex;
        g.lineWidth = 1.5;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(px + 25, py - 14);
        g.lineTo(px + 25, ys[1] + bh / 2);
        g.lineTo(cx, ys[1] + bh / 2);
        g.stroke();
        g.setLineDash([]);
        if (stage >= 1) {
          g.beginPath();
          g.moveTo(cx + 110, ys[1] + 30);
          g.lineTo(cx + 110, ys[0] + bh / 2 + 10);
          g.stroke();
        }
        const total = 1;
        const pp = stage === 0 ? clamp(lt / 2.5) * 0.4 : stage === 1 ? 0.4 + clamp(lt / 2.5) * 0.3 : 0.7 + clamp(lt / 2.5) * 0.3;
        const dotY = pp < 0.4 ? lerp(py - 14, ys[1] + bh / 2, pp / 0.4) : ys[1] + bh / 2 - (pp - 0.4) / 0.6 * (bh * 1.0);
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(pp < 0.4 ? px + 25 : cx + 110, dotY, 4, 0, 7);
        g.fill();
      }

      // the script and the protected folder
      const sx = pad + 20;
      lines.forEach((l, i) => {
        const a = stage >= 2 ? clamp((lt - i * 0.25) / 0.3) : 0;
        if (a > 0) {
          g.globalAlpha = a;
          c.text(l, sx, ys[0] + 42 + i * 14, { mono: true, size: 10.5, color: l.startsWith("#") ? MUTE : "#e6e9e7" });
          g.globalAlpha = 1;
        }
      });
      const fx = ctx.w - pad - 190;
      const open = k > 0.5;
      g.fillStyle = "rgba(255,255,255,0.04)";
      c.rr(fx, ys[0] + 28, 170, bh - 42, 9);
      g.fill();
      g.strokeStyle = open ? ctx.col.sigHex : ctx.col.warnHex;
      g.stroke();
      c.text("/srv/private", fx + 14, ys[0] + 52, { mono: true, size: 11 });
      c.text(open ? "chmod 755  readable" : "chmod 000  locked", fx + 14, ys[0] + 72, { mono: true, size: 10, color: open ? ctx.col.sigHex : ctx.col.warnHex });
      ctx.read("dev", "Device", plugged ? "plugged in" : "removed", undefined, !plugged);
      ctx.read("ev", "Last event", plugged ? "USB_DEVICE_ADD" : "USB_DEVICE_REMOVE");
      ctx.read("ac", "/srv/private", open ? "755" : "000", open ? 100 : 6, !open);
    },
  };
}

const variants: Record<string, (ctx: Ctx, c: C2D) => SimScene> = { photos, files, shop, usb };
const make: Factory = (ctx, variant) => {
  const c = create2d(ctx);
  return (variants[variant] ?? photos)(ctx, c);
};
export default make;
