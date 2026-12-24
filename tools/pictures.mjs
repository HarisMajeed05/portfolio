// Photographs the running site: a still of every room, and the share picture of every page.
// usage: node pictures.mjs still folder, or node pictures.mjs cell folder 0/1 slug,slug, or node pictures.mjs og folder 0/1 home,slug,slug (site on localhost:4402, needs playwright-core and Edge)
import { chromium } from "playwright-core"; const [, , mode, out, part = "0/1"] = process.argv, [pi, pn] = part.split("/").map(Number), base = process.env.SITE ?? "http://localhost:4402/portfolio/";
const b = await chromium.launch({ channel: "msedge", headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = async (w, h, dpr, css) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: w < h, hasTouch: w < h }); await c.addInitScript((css) => addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", `<style>astro-dev-toolbar,.top,.dock,.bar,.load,.rail,.eye{display:none!important}${css}</style>`)), css); return c.newPage(); };
if (mode === "still") for (const [w, h, d, x] of [[1600, 900, 1, ""], [390, 780, 2, "-m"]]) {
  const p = await page(w, h, d, "main,.marks{opacity:0!important}"); await p.goto(base); await p.waitForFunction("window.world&&document.documentElement.classList.contains('ready')");
  const at = ["hero", "me", "table", "sink", "pitch", "mat", "bust", "rice", "night"]; for (const r of at) { await p.evaluate((r) => { const L = [1.05, 1.7, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 4.6], i = ["hero", "me", "table", "sink", "pitch", "mat", "bust", "rice", "wall"].indexOf(r), k = document.querySelector(".walk").offsetHeight / (L.reduce((a, b) => a + b, 0) + 1); scrollTo(0, i < 0 ? 1e6 : (L.slice(0, i).reduce((a, b) => a + b, 0) + .3 * L[i]) * k); }, r); await p.waitForTimeout(4300); await p.screenshot({ path: `${out}/${r}${x}.png` }); }
}
else if (mode === "cell") for (const [w, h, d, x] of [[1600, 900, 1, ""], [390, 780, 2, "-m"]]) {
  const p = await page(w, h, d, "main,.marks,.eye{opacity:0!important}"), slugs = process.argv[5].split(","); await p.addInitScript(() => sessionStorage.setItem("cover", "1"));
  for (let i = pi; i < slugs.length; i += pn) { await p.goto(`${base}work/${slugs[i]}/`); await p.waitForFunction("window.world&&document.documentElement.classList.contains('ready')"); await p.waitForTimeout(2600); await p.screenshot({ path: `${out}/${slugs[i]}${x}.png` }); }
}
else { const slugs = process.argv[5].split(","), p = await page(1200, 630, 1, ".back,.go,.lab,.case__meta,.sim__act,.sim__stages,.sim__read,.sim__foot{display:none!important}.case__txt{top:13%!important}.case__txt h1{font-size:68px!important}.case .lead{font-size:26px!important}.room--hero .huge{font-size:56px!important}.room--hero .lead{font-size:23px!important}.case--sim .case__hero{padding:50px 48px!important}.sim{min-height:0!important;height:510px;grid-template-rows:1fr!important}");
  for (let i = pi; i < slugs.length; i += pn) { const s = slugs[i]; await p.goto(base + (s === "home" ? "" : `work/${s}/`)); await p.waitForTimeout(s === "home" ? 7000 : 8200); await p.screenshot({ path: `${out}/${s}.png` }); } }
await b.close();
