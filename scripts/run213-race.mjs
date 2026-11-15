import { chromium } from "playwright";

const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.evaluate(() => {
  try { window.__gameTest.set({ hasHorse: true, horseName: "Clover" }); } catch {}
});
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
const hook = await page.evaluate(() => ({ screen: window.__gameTest?.get?.()?.screen, maple: window.__mapleRace ? Object.keys(window.__mapleRace) : null, world: window.__gameTest?.get?.()?.world, house: window.__gameTest?.live?.()?.house }));
console.log("hook after boot", JSON.stringify(hook));
await page.waitForFunction(() => Boolean(window.__mapleRace?.ride), null, { timeout: 30000 });

async function snapshot() {
  return page.evaluate(() => {
    const g = window.__gameTest.store();
    const r = window.__mapleRace.state();
    return {
      coins: g.coins,
      heartsExtra: g.heartsExtra ?? 0,
      heartsFrom: [...(g.heartsFrom ?? [])],
      chests: (g.openedChests ?? []).filter((k) => String(k).includes("maple")),
      line: r?.line ?? null,
      say: r?.say ?? null,
      done: Boolean(r?.done),
      mode: r?.mode ?? null,
      t: r?.t ?? null,
      playerFirst: r?.playerFirst,
      banner: window.__gameTest.live().banner,
    };
  });
}

async function resetPrizes() {
  await page.evaluate(() => {
    const g = window.__gameTest.store();
    const chests = (g.openedChests ?? []).filter((k) => !String(k).includes("maple-race"));
    const heartsFrom = (g.heartsFrom ?? []).filter((id) => id !== "maple-race");
    window.__gameTest.set({
      openedChests: chests,
      heartsFrom,
      heartsExtra: 0,
      coins: 10,
    });
    window.__mapleRace.cancel();
  });
}

async function ride(kind, timeoutMs = 90000) {
  await page.evaluate((kind) => window.__mapleRace.ride(kind), kind);
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    last = await page.evaluate(() => {
      const r = window.__mapleRace.state();
      return {
        done: Boolean(r?.done),
        t: r?.t ?? 0,
        next: r?.next ?? null,
        mode: r?.mode ?? null,
        drive: window.__mapleRace.drive(),
        pos: window.__mapleRace.pos(),
        mounted: window.__mapleRace.pos()?.mounted,
      };
    });
    if (last.done) return last;
    await page.waitForTimeout(250);
  }
  console.log("TIMEOUT", kind, JSON.stringify(last));
  throw new Error("ride timed out: " + kind);
}

const report = [];

await resetPrizes();
const before = await snapshot();
report.push({ step: "before", ...before });

const clock1 = await ride("clock");
const afterClock = await snapshot();
report.push({ step: "clock-1", ride: clock1, ...afterClock });

const clock2 = await ride("clock");
const afterClock2 = await snapshot();
report.push({ step: "clock-2-repeat", ride: clock2, ...afterClock2 });

// persist and reload to prove payOnce / heart stay
await page.evaluate(() => window.__gameTest.save());
await page.evaluate(() => window.__gameTest.resume(0));
await page.waitForTimeout(4000);
await page.waitForFunction(() => Boolean(window.__mapleRace?.ride), null, { timeout: 20000 });
await page.evaluate(() => {
  try { window.__gameTest.set({ hasHorse: true, horseName: "Clover" }); } catch {}
});
const afterReload = await snapshot();
report.push({ step: "after-reload", ...afterReload });

const lose = await ride("versus-lose");
const afterLose = await snapshot();
report.push({ step: "versus-lose", ride: lose, ...afterLose });

const win = await ride("versus");
const afterWin = await snapshot();
report.push({ step: "versus-win", ride: win, ...afterWin });

const win2 = await ride("versus");
const afterWin2 = await snapshot();
report.push({ step: "versus-win-repeat", ride: win2, ...afterWin2 });

report.forEach((row) => console.log("STEP", JSON.stringify(row)));
console.log(JSON.stringify(report, null, 2));

const ok =
  afterClock.line === "Yeehaw! Nice ridin'!" &&
  afterClock.chests.includes("pay:maple-race-rupees") &&
  afterClock.heartsFrom.includes("maple-race") &&
  afterClock.coins === 10 + 25 &&
  afterClock.heartsExtra === 1 &&
  afterClock2.coins === afterClock.coins &&
  afterClock2.heartsExtra === 1 &&
  afterReload.chests.includes("pay:maple-race-rupees") &&
  afterReload.heartsFrom.includes("maple-race") &&
  afterLose.say === "Nobody beats me!" &&
  afterLose.playerFirst === false &&
  afterWin.line === "Yeehaw! Nice ridin'!" &&
  afterWin.playerFirst === true &&
  afterWin.chests.includes("pay:maple-race-vs") &&
  afterWin2.coins === afterWin.coins;

console.log(ok ? "RACE_E2E_OK" : "RACE_E2E_FAIL");
await browser.close();
if (!ok) process.exit(1);
