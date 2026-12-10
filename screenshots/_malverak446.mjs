import { chromium } from "playwright";
const out = "screenshots/run446";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 300)));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const ev = (fn, arg) => page.evaluate(fn, arg);
await page.goto("http://127.0.0.1:8080/?nostory&noshot&enemies=1&quality=low&t=" + Date.now(), { waitUntil: "commit", timeout: 120000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 240000, polling: 1000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest.live?.()?.playT > 1.5, null, { timeout: 600000, polling: 1000 });
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid], canvas + div { opacity: 0 !important; }` }).catch(() => {});
await ev(() => { window.__gameTest.set({ worldsCleared: ["grove","cavern","lake","marsh","crater","grave","ridge","spire"], hasSword: true, hp: 99 }); window.__gameTest.enter("keep"); });
await page.waitForTimeout(8000);
log(JSON.stringify(await ev(() => { const L = window.__gameTest.live(); return { x: L.x, z: L.z, world: window.__gameTest.get().world, boss: L.bossTitle }; })));
for (let k = 0; k < 6; k++) {
  await ev(() => { const L = window.__gameTest.live(); L.storyOff = true; L.cine = null; L.hp = 99; if (!window.__mv) { window.__mv = 1; L.x = 0; L.z = -2.5; } });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/malverak-${k}.png`, timeout: 200000 });
  log("shot", k, JSON.stringify(await ev(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(1), z: +L.z.toFixed(1), boss: L.bossTitle, hp: L.bossHp }; })));
}
// kill him
await ev(() => window.__gameTest.store().markDefeated("keep", "keep-malverak"));
await page.waitForTimeout(6500);
log("after", JSON.stringify(await ev(() => ({ q: window.__gameTest.get().quests.malverakBeaten, w: window.__gameTest.get().world, banner: window.__gameTest.live().banner }))));
await page.waitForTimeout(6000);
log("later", JSON.stringify(await ev(() => ({ w: window.__gameTest.get().world, story: window.__gameTest.live().story?.id ?? null }))));
await browser.close();
