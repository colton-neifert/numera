import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { existsSync } from "node:fs";
const out = "screenshots/run178/hero-authored";
mkdirSync(out, { recursive: true });
const log = (s) => console.log("phase", s);
log("open");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: [
    "--no-sandbox",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 720, height: 820 }, deviceScaleFactor: 1 });
let logs = [];
page.on("pageerror", (e) => {
  logs.push(e.message);
  console.log("PAGE", e.message);
});
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 220));
});
log("goto");
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
log("waitgame");
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 12000 });
log("boot");
await page.evaluate(() => window.__gameTest.boot());
log("waitworld");
await page.waitForFunction(
  () => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"),
  null,
  { timeout: 25000 },
);
await page.waitForTimeout(1400);
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.hasSword = true;
  l.hasShield = false;
  l.holding = "sword";
  l.charView = false;
  l.viewerAnim = "idle";
  l.viewerWire = false;
  l.viewerYaw = 0;
  l.viewerPitch = 0.07;
  l.viewerDist = 4.0;
});
await page.waitForTimeout(1200);
log("view");
const image = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
writeFileSync(out + "/ingame-view.png", Buffer.from(image.split(",")[1], "base64"));
const perf = await page.evaluate(() => ({
  sole: window.__sole,
  live: window.__gameTest.live().standLift,
  canvas: [document.querySelector("canvas").width, document.querySelector("canvas").height],
}));
writeFileSync(out + "/ingame-probe.json", JSON.stringify({ logs, perf }, null, 2));
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.charView = true;
  l.viewerWire = false;
  l.x = 59;
  l.z = -20;
  l.yaw = 0;
  l.shotCam = { x: 58, y: 1.25, z: -23.4, lx: 59, ly: 1.02, lz: -20 };
  l.day = 0.36;
});
await page.waitForTimeout(1200);
log("world");
const world = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
writeFileSync(out + "/in-game.png", Buffer.from(world.split(",")[1], "base64"));
for (const anim of ["idle", "run", "walk", "swing"]) {
  await page.evaluate((a) => {
    const l = window.__gameTest.live();
    l.charView = false;
    l.viewerAnim = a;
    l.viewerYaw = 0;
    l.viewerPitch = 0.07;
    l.viewerDist = 4.0;
    l.shotCam = null;
  }, anim);
  await page.waitForTimeout(700);
  const url = await page.evaluate(() =>
    document.querySelector("canvas")?.toDataURL("image/jpeg", 0.95),
  );
  writeFileSync(`${out}/${anim}.jpg`, Buffer.from(url.split(",")[1], "base64"));
}
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.charView = false;
  l.viewerAnim = "idle";
  l.viewerWire = true;
});
await page.waitForTimeout(500);
const wire = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
writeFileSync(out + "/silhouette-wire.png", Buffer.from(wire.split(",")[1], "base64"));
writeFileSync(out + "/browser.log", logs.join("\n"));
await browser.close();
console.log("Authored hero captures finished", out);
