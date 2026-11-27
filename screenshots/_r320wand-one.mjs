// Run 320: type "Big Daddy" in the wand (or call runWand directly) and shoot the spawned bike.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const out = "screenshots/run320/wand/wand-bigdaddy.png";
mkdirSync("screenshots/run320/wand", { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errs.push("console:" + m.text()); });
await page.addInitScript(() => { try { localStorage.setItem("numera.wand", "1"); } catch {} });
await page.goto("http://127.0.0.1:8080/?quality=high&wand=1", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(5000);

const dump = async (tag) => {
  const info = await page.evaluate(() => ({
    href: location.href,
    wandLs: localStorage.getItem("numera.wand"),
    btn: Boolean(document.querySelector("[aria-label=\"Payton's Wand\"]")),
    labels: [...document.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") || "").filter(Boolean).slice(0, 16),
    world: window.__gameTest?.get?.()?.currentWorld,
  }));
  console.log(tag, JSON.stringify(info), "errs", JSON.stringify(errs.slice(0, 8)));
  return info;
};
let info = await dump("before");
if (!info.btn) {
  // 5 taps in the top-left unlocks the wand
  for (let i = 0; i < 5; i++) await page.mouse.click(20, 20);
  await page.waitForTimeout(800);
  info = await dump("after-taps");
}

const AT = { x: 85, z: 70 };
await page.evaluate(({ x, z }) => {
  const g = window.__gameTest;
  g.set?.({ hasSword: true, hasShield: true });
  const l = g.live();
  l.day = 0.45; l.hasShield = true; l.holding = "sword"; l.noBlink = true;
  l.paused = false; l.house = null; l.sit = false; l.speed = 0; l.yaw = 0; l.cine = null;
  l.bigDaddy = false; l.x = x; l.z = z;
  l.bikeX = null; l.bikeZ = null; l.bikeCall = false; l.mounted = false; l.rideKind = "";
}, AT);

let used = "none";
if (info.btn) {
  await page.evaluate(() => document.querySelector("[aria-label=\"Payton's Wand\"]")?.click());
  const hasCmd = await page.waitForFunction(() => Boolean(document.querySelector("[aria-label='Wand command']")), null, { timeout: 8000 }).then(() => true).catch(() => false);
  if (hasCmd) {
    await page.evaluate(() => {
      const input = document.querySelector("[aria-label='Wand command']");
      const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      proto?.call(input, "Big Daddy");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.closest("form")?.requestSubmit();
    });
    used = "ui";
  }
}
if (used !== "ui") {
  const r = await page.evaluate(async () => {
    const m = await import("/src/game/wandCommands.ts");
    return m.runWand("Big Daddy");
  }).catch((e) => ({ ok: false, msg: String(e) }));
  console.log("runWand import", r);
  used = "import";
}

const ok = await page.waitForFunction(() => window.__gameTest.live().bikeX != null, null, { timeout: 8000 }).then(() => true).catch(() => false);
await page.evaluate(({ x, z }) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: x + 1.2, y: l.y + 1.2, z: z + 4.0, lx: x + 0.8, ly: l.y + 0.7, lz: z };
}, AT);
await page.waitForTimeout(1800);
const result = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { hint: l.hint, msg: document.querySelector("[aria-live='polite']")?.textContent ?? "", bikeX: l.bikeX, bikeZ: l.bikeZ, d: l.bikeX != null ? Math.hypot(l.bikeX - l.x, l.bikeZ - l.z) : null };
});
console.log("wand result", JSON.stringify(result), "spawned", ok, "via", used);
const cdp = await page.context().newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
writeFileSync(out, Buffer.from(data, "base64"));
await cdp.detach();
console.log("shot wand-bigdaddy");
await browser.close().catch(() => {});
process.exit(0);
