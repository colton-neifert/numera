import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: `screenshots/run155/jail-${n}.png` });
const G = { x: 150, z: 110 };
const st = () => L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store(); const j = window.__gameTest.jail(); return { realm: l.realm, x: +(l.x - 5200).toFixed(1), z: +(l.z - 5200).toFixed(1), hp: g.hp, jail: g.quests?.jail, free: g.quests?.jailFree, wall: g.quests?.jailWall, magic: g.quests?.magic, fire: g.quests?.skill_fire, c0: g.quests?.c0, mp: +(l.mp || 0).toFixed(2), ring: !!l.fireRing, n0: j.ninjas[0].st, hp0: j.ninjas[0].hp, caught: l.jailCaught, banner: l.banner }; });
const cam = (c) => L((c) => { window.__gameTest.live().shotCam = c; }, c);
await L(() => { window.__gameTest.set({ hasSword: true, hasShield: true, holding: "sword" }); window.__gameTest.store().setQuest("jail", 1); });
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 143.4, z: 110 }; }); await page.waitForTimeout(1500); }
await L(() => { const l = window.__gameTest.live(); l.x = 143.5; l.z = 110; });
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.x = 5206; l.z = 5214; l.yaw = -Math.PI / 2; });
await page.waitForTimeout(400);
await cam({ x: 5203.6, y: 7.4, z: 5210.5, lx: 5207.5, ly: 7, lz: 5214 });
await shot("drop");
await page.waitForTimeout(1500);
await cam(null);
let sb = false, sl = false;
for (let i = 0; i < 120; i++) {
  await L(() => { const l = window.__gameTest.live(); const n = window.__gameTest.jail().ninjas[0]; l.yaw = Math.atan2(-(n.x - l.x), -(n.z - l.z)); });
  await page.keyboard.press("v");
  await page.waitForTimeout(450);
  const s = await st();
  if (!sb && s.n0 === "block") { await L(() => { const l = window.__gameTest.live(); const n = window.__gameTest.jail().ninjas[0]; const fx = -Math.sin(n.yaw), fz = -Math.cos(n.yaw); l.shotCam = { x: n.x + fx * 2.4 + fz * 0.8, y: 6.7, z: n.z + fz * 2.4 - fx * 0.8, lx: n.x, ly: 6.2, lz: n.z }; }); await shot("block"); await cam(null); sb = true; }
  if (!sl && s.n0 === "leap") { await L(() => { const l = window.__gameTest.live(); const n = window.__gameTest.jail().ninjas[0]; l.shotCam = { x: (l.x + n.x) / 2 + 3, y: 7.4, z: (l.z + n.z) / 2 - 3, lx: n.x, ly: 6.8, lz: n.z }; }); await shot("leap"); await cam(null); sl = true; }
  if (i % 8 === 0) console.log("fight", i, JSON.stringify(s));
  if ((s.free ?? 0) & 1) break;
}
await browser.close();
