// Run 333: hero outfits in the Character Viewer. OUT, IDS (comma, "base" = none), VIEWS (front,q,back,side) env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run333/outfits"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 720, height: 900 } });
p.setDefaultTimeout(240000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 300)); });
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 120000 });
await p.waitForTimeout(3000);
await p.evaluate(() => { const l = window.__gameTest.live(); l.charView = true; l.viewerAnim = "idle"; l.studioLight = "afternoon"; l.viewerDist = 4.6; l.viewerLookY = 0.95; l.viewerPitch = 0.05; });
await p.waitForTimeout(2500);
// hide the viewer's panel, keep its canvases
await p.addStyleTag({ content: ".z-\\[90\\] > div:first-child, .z-\\[90\\] > div:last-child { display:none !important }" });
const ids = (process.env.IDS || "base,iron,fire,jungle,skull,heavy,cliff,snow,royal,sky,desert").split(",");
const views = (process.env.VIEWS || "front,q").split(",");
const yaw = { front: 0, q: 0.7, side: Math.PI / 2, back: Math.PI };
const W = +(process.env.WAIT || 3500);
for (const id of ids) {
  await p.evaluate((id) => window.__gameTest.set(id.startsWith("suit-") ? { heroOutfit: "", wearSuit: id.slice(5) } : { heroOutfit: id === "base" ? "" : id, wearSuit: "" }), id);
  await p.waitForTimeout(W);
  for (const v of views) {
    await p.evaluate(([y]) => { window.__viewerTurn = y; }, [yaw[v]]);
    await p.waitForTimeout(1500);
    const el = null;
    await p.screenshot({ path: `${OUT}/${id}-${v}.png` });
  }
  console.log("shot", id);
}
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
