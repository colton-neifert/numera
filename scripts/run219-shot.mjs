import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run219";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(4000);
console.log("page-text", JSON.stringify(await page.evaluate(() => document.body.innerText.slice(0, 180))).slice(0, 180));
await page.addStyleTag({ content: `
  body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }
  [data-testid="minimap"] { display: none !important; opacity: 0 !important; }
` });

const cineShots = [
  { n: "cine-swoop", phase: "swoop", t: 2.6, side: false },
  { n: "cine-roar", phase: "roar", t: 6.6, side: false },
  { n: "cine-fire", phase: "fire", t: 9.6, side: false },
  { n: "cine-land", phase: "land", t: 16.5, side: false },
  { n: "onyx-side", phase: "swoop", t: 2.6, side: true },
];

for (const s of cineShots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("onyxFieldSwoop", 0);
    setQ?.("mossbeardMeet", 1);
    l.onyxHold = true;
    l.mossHold = false;
    l.onyxSide = !!s.side;
    l.house = null;
    l.inForest = false;
    l.x = 8; l.z = -72; l.speed = 0;
    l.cine = { kind: "onyx", phase: s.phase, t: s.t, short: false };
    l.day = (((17.9 - 6) % 24) + 24) % 24 / 24;
  }, s);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n, await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { cine: l.cine, side: l.onyxSide, cam: l.shotCam };
  }));
}

const mossShots = [
  { n: "moss-house", t: 0.12 },
  { n: "moss-meet", t: 1.85 },
];
for (const s of mossShots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("onyxFieldSwoop", 1);
    setQ?.("mossbeardMeet", 0);
    l.onyxHold = false;
    l.onyxSide = false;
    l.mossHold = true;
    l.house = null;
    l.inForest = true;
    l.x = -126; l.z = -150; l.speed = 0;
    l.talking = false;
    l.pendingTalk = null;
    l.cine = { kind: "moss", phase: "talk", t: s.t, short: false };
    l.day = (((17.9 - 6) % 24) + 24) % 24 / 24;
  }, s);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n, await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { cine: l.cine, hold: l.mossHold, cam: l.shotCam, talking: l.talking };
  }));
}

await browser.close();
console.log("done", out);
