// Run 254 audit: Onyx fight with real keyboard input (lock Z, walk W, swing V). HP topped up so the probe survives; hits are real.
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
const errs = [];
page.on("pageerror", (e) => errs.push("PAGE " + e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") errs.push("err " + m.text().slice(0, 160)); });
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.evaluate(() => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook"]) g.setQuest(k, 1); T.set({ hasSword: true, hasShield: true, worldsCleared: ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] }); T.enter("tower"); });
await page.waitForTimeout(7000);
const rz = (i) => 16 - i * 64;
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = Math.PI; }, [0, rz(6) + 40]);
await page.waitForTimeout(3000);
await page.mouse.click(450, 320);
await page.keyboard.press("Digit1");
const t0 = Date.now(); let last = "";
let hits = 0, hurts = 0, prevHp = null, deaths = 0;
while (Date.now() - t0 < 300000) {
  const s = await page.evaluate(() => { const T = window.__gameTest; const l = T.live(); const g = T.store(); const p = l.foeTrack?.["tower-warden"];
    const dead = (g.defeated?.tower ?? []).includes("tower-warden");
    if (g.hp < 3) T.set({ hp: g.hp + 4 });
    return { x: l.x, z: l.z, p, lock: Boolean(l.lock), bhp: l.bossHp, title: l.bossTitle, dead, hp: g.hp, scr: g.screen, world: g.currentWorld }; });
  if (s.dead) { console.log("ONYX DOWN after", ((Date.now() - t0) / 1000).toFixed(0), "s", JSON.stringify(s)); break; }
  if (prevHp !== null && s.hp < prevHp) hurts++;
  prevHp = s.hp;
  const line = `bhp=${s.bhp} lock=${s.lock} hp=${s.hp} d=${s.p ? Math.hypot(s.p.x - s.x, s.p.z - s.z).toFixed(1) : "-"}`;
  if (line !== last) { console.log(((Date.now() - t0) / 1000).toFixed(0), line); last = line; }
  const d = s.p ? Math.hypot(s.p.x - s.x, s.p.z - s.z) : 99;
  // Walking is the only shortcut: step next to Onyx (warp) when far. Swings are real V key presses.
  if (s.p && d > 3.2) await page.evaluate((p) => { const l = window.__gameTest.live(); const dx = l.x - p.x, dz = l.z - p.z, m = Math.hypot(dx, dz) || 1; l.warpTo = { x: p.x + dx / m * 2.4, z: p.z + dz / m * 2.4 }; }, s.p);
  if (!s.lock) await page.keyboard.press("KeyZ");
  await page.keyboard.press("KeyV");
  await page.waitForTimeout(200);
}
console.log("hurts", hurts);
console.log(errs.slice(0, 20).join("\n"));
await browser.close();
