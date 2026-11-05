import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);
const mod = await page.evaluate(async () => {
  const m = await import("/src/game/world3d/fieldHub.ts?t=" + Date.now());
  const west = m.HUB_EXITS.find((e) => e.id === "west");
  // Monkey: wrap beginRealm by invoking start and reading realmWarp
  const l = window.__gameTest.live();
  l.realm = "surface"; l.realmWarp = null; l.x = -220; l.z = 50;
  west.start();
  const w = l.realmWarp;
  return { warp: w && { x: w.x, z: w.z, yaw: w.yaw, name: w.name, realm: w.realm, walk: w.walk } };
});
console.log("startWarp", JSON.stringify(mod));
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(100);
  const st = await page.evaluate(() => {
    const l = window.__gameTest.live();
    const w = l.realmWarp;
    return { i: 0, realm: l.realm, name: l.realmName, fade: +l.sleepFade.toFixed(2), phase: w?.phase || "", wx: w?.x, wz: w?.z, x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  });
  if (i % 3 === 0 || st.phase === "hold" || (st.phase === "in" && i < 20)) console.log(JSON.stringify(st));
  if (!st.phase && st.fade < 0.1 && i > 5) { console.log("DONE", JSON.stringify(st)); break; }
}
await page.screenshot({ path: "screenshots/run177/fieldhub/west-dbg.png" });
await browser.close();
