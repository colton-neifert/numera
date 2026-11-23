// Run 267: Time Freezer on Thornmantis (cavern) / Brinecoil (marsh). Usage: node scripts/run267-boss-freeze.mjs cavern|marsh
import { chromium } from "playwright";
const W = process.argv[2] || "cavern"; const ID = W === "cavern" ? "thornmantis" : "brinecoil"; const HK = "__" + ID; const RULES = W === "cavern" ? "thornmantisRules" : "brinecoilRules";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 680 } });
const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.evaluate((W) => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook", "timeFreezer", "tp8Unlock"]) g.setQuest(k, 4); g.setQuest("c0", 11); T.set({ hasSword: true, hasShield: true, hp: 44, worldsCleared: ["grove", "lake"] }); T.enter(W); }, W);
await page.waitForTimeout(9000);
const home = await page.evaluate(async ([R, W]) => { const m = await import("/src/game/world3d/" + R + ".ts"); const a = W === "cavern" ? m.ARENA : m.LAKE; const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: a.x, z: a.z + (W === "cavern" ? 7 : 1) }; l.yaw = 0; return a; }, [RULES, W]);
await page.waitForTimeout(3500);
const snap = () => page.evaluate(([HK, ID]) => { const l = window.__gameTest.live(); const b = window[HK]?.brain; const bt = l.bossTrack[ID + "-boss"]; return { st: b?.st, x: +(b?.x ?? 0).toFixed(2), z: +(b?.z ?? 0).toFixed(2), tracked: Boolean(bt), frz: +((l.foeFreeze[ID + "-boss"] ?? -9) - l.playT).toFixed(2) }; }, [HK, ID]);
await page.evaluate(([HK, W]) => window[HK].set(W === "cavern" ? "wake" : "rise", 0), [HK, W]);
for (let i=0;i<3;i++){ await page.waitForTimeout(2000); console.log("poll", JSON.stringify(await page.evaluate(([HK]) => ({bt: window[HK].brain.t, st: window[HK].brain.st, pt: window.__gameTest.live().playT}), [HK]))); }
// wait until awake
let s; for (let i = 0; i < 40; i++) { s = await snap(); if (s.tracked && !["wake","rise"].includes(s.st)) break; await page.waitForTimeout(1000); }
console.log("dbg", JSON.stringify(await page.evaluate(([HK]) => { const l = window.__gameTest.live(); return { story: l.story, talking: !!l.talking, paused: l.paused, rw: !!l.roomWarp, co: !!l.chestOpen, bt: window[HK].brain.t, pt: l.playT, hp: window[HK].brain.hp, x: l.x, z: l.z, scr: window.__gameTest.get().screen }; }, [HK])));
console.log("awake", JSON.stringify(s));
const c0 = await snap(); await page.waitForTimeout(1000); const c1 = await snap(); console.log("control 1s move", Math.hypot(c1.x - c0.x, c1.z - c0.z).toFixed(2), c1.st);
await page.evaluate(() => { window.__gameTest.live().timeFreezeReady = -9; });
await page.keyboard.press("Digit3");
await page.waitForTimeout(500);
const a = await snap(); console.log("after cast", JSON.stringify(a));
await page.screenshot({ path: "screenshots/run267/"+ID+"-frozen.jpg", type: "jpeg", quality: 80 });
await page.waitForTimeout(1000);
const b = await snap(); console.log("mid-freeze", JSON.stringify(b), "moved since cast", Math.hypot(b.x - a.x, b.z - a.z).toFixed(2));
await page.waitForTimeout(3500);
const c = await snap(); console.log("after thaw", JSON.stringify(c));
console.log("errors", JSON.stringify(errs));
await browser.close();
