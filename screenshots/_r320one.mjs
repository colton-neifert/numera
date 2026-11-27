// Run 320: one fresh-browser shot (CDP can freeze if you capture several times on one page).
// Usage: node screenshots/_r320one.mjs <kind> [outfile]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const kind = process.argv[2] || "full-front";
const out = process.argv[3] || `screenshots/run320/wand/${kind}.png`;
mkdirSync("screenshots/run320/wand", { recursive: true });

const cams = {
  "full-front": { ox: 0, oy: 1.05, oz: 2.55, ly: 0.8, hide: true },
  "full-q34": { ox: 1.8, oy: 1.1, oz: 2.15, ly: 0.8, hide: true },
  "boots": { ox: 0.15, oy: 0.32, oz: 1.05, ly: 0.2, hide: true, tight: true },
  "boots-q34": { ox: 0.7, oy: 0.38, oz: 0.85, ly: 0.2, hide: true, tight: true },
  "wand-bigdaddy": { ox: 1.2, oy: 1.2, oz: 4.0, lx: 0.8, ly: 0.7, hide: false, wand: true, meadow: true },
};

const spec = cams[kind];
if (!spec) throw new Error("unknown kind " + kind);

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
if (spec.wand) await page.addInitScript(() => { try { localStorage.setItem("numera.wand", "1"); } catch {} });
await page.goto(`http://127.0.0.1:8080/?quality=high${spec.wand ? "&wand=1" : ""}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(5200);

const AT = spec.meadow ? { x: 85, z: 70 } : null;
await page.evaluate(({ hide, at }) => {
  const g = window.__gameTest;
  g.set?.({ hasSword: true, hasShield: true });
  const l = g.live();
  l.day = 0.45;
  l.hasShield = true;
  l.holding = "sword";
  l.noBlink = true;
  l.paused = false;
  l.house = null;
  l.sit = false;
  l.speed = 0;
  l.strafe = 0;
  l.yaw = 0;
  l.cine = null;
  l.bigDaddy = false;
  l.mounted = false;
  l.rideKind = "";
  l.bikeX = null;
  l.bikeZ = null;
  if (at) { l.x = at.x; l.z = at.z; }
}, { hide: !!spec.hide, at: AT });

if (spec.hide) {
  await page.addStyleTag({
    content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
  });
}
await page.waitForTimeout(800);

if (spec.wand) {
  await page.waitForFunction(() => Boolean(document.querySelector("[aria-label=\"Payton's Wand\"]")), null, { timeout: 15000 });
  await page.evaluate(() => document.querySelector("[aria-label=\"Payton's Wand\"]")?.click());
  await page.waitForFunction(() => Boolean(document.querySelector("[aria-label='Wand command']")), null, { timeout: 10000 });
  await page.evaluate(() => {
    const input = document.querySelector("[aria-label='Wand command']");
    const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    proto?.call(input, "Big Daddy");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.closest("form")?.requestSubmit();
  });
  const ok = await page.waitForFunction(() => window.__gameTest.live().bikeX != null, null, { timeout: 10000 }).then(() => true).catch(() => false);
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { hint: l.hint, msg: document.querySelector("[aria-live='polite']")?.textContent ?? "", bikeX: l.bikeX, bikeZ: l.bikeZ, d: l.bikeX != null ? Math.hypot(l.bikeX - l.x, l.bikeZ - l.z) : null };
  });
  console.log("wand result", JSON.stringify(info), "spawned", ok);
}

await page.evaluate((spec) => {
  const l = window.__gameTest.live();
  const lx = l.x + (spec.lx ?? 0);
  l.shotCam = { x: l.x + spec.ox, y: l.y + spec.oy, z: l.z + spec.oz, lx, ly: l.y + spec.ly, lz: l.z };
}, spec);
await page.waitForTimeout(1600);

const cdp = await page.context().newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
writeFileSync(out, Buffer.from(data, "base64"));
await cdp.detach();
console.log("shot", kind, out);
await browser.close().catch(() => {});
process.exit(0);
