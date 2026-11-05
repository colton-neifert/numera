import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
page.on("framenavigated", (f) => { if (f === page.mainFrame()) console.log("NAV", f.url().slice(0, 80)); });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);

// Direct beginRealm to deepwood like enterDeepwood
const r = await page.evaluate(async () => {
  const l = window.__gameTest.live();
  l.realm = "surface";
  l.x = 0; l.z = -108;
  const { beginRealm } = await import("/src/game/world3d/realms.ts");
  const { GLADES } = await import("/src/game/world3d/deepShape.ts");
  const g = GLADES[0];
  beginRealm("deepwood", g.name, g.x, g.z - (g.r - 6), Math.PI, true);
  return { started: Boolean(l.realmWarp), name: g.name };
});
console.log("start", r);
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(150);
  const st = await page.evaluate(() => {
    const l = window.__gameTest?.live?.();
    if (!l) return { dead: true };
    return { realm: l.realm, name: l.realmName, fade: +l.sleepFade.toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  }).catch((e) => ({ dead: true, err: e.message }));
  if (i % 4 === 0) console.log(i, JSON.stringify(st));
  if (st.dead || (st.realm === "deepwood" && !st.warp && st.fade < 0.2)) { console.log("END", JSON.stringify(st)); break; }
}
await browser.close();
