// Run 234: Garrow / hints / waystone cine gate on the 8-temple trail (in-page module imports, same store).
import { chromium } from "playwright";
const out = "screenshots/run234";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
const r = await page.evaluate(async () => {
  const T = window.__gameTest;
  const g = T.store();
  for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen"]) g.setQuest(k, 1);
  T.set({ hasSword: true, hasShield: true });
  const d = await import("/src/game/dialogue.ts");
  const h = await import("/src/game/hint.ts");
  const ord = await import("/src/game/order.ts");
  const ctx = () => { const s = T.store(); return { name: "Tester", met: s.metNpcs, gems: s.gems, quests: s.quests }; };
  const snap = () => { const s = T.store(); return { ...s, currentWorld: s.currentWorld }; };
  const outp = {};
  outp.freshGarrow = d.garrowLines(ctx()).map((l) => l.text);
  outp.freshHint = h.nextStep(snap());
  T.set({ worldsCleared: ["grove"] });
  outp.afterGroveHint = h.nextStep(snap());
  outp.rootsOpen = ord.cavernRevealed(["grove"], T.store().quests);
  outp.swirlAfterGrove = ord.marshRevealed(["grove"], T.store().quests);
  T.set({ worldsCleared: ["grove", "cavern", "lake", "marsh"] });
  outp.fourHint = h.nextStep(snap());
  outp.craterTurn = ord.craterTurn(T.store().worldsCleared, T.store().quests);
  outp.fourGarrow = d.garrowLines(ctx()).map((l) => l.text).slice(0, 3);
  T.set({ worldsCleared: ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] });
  outp.allHint = h.nextStep(snap());
  T.set({ worldsCleared: [] });
  return outp;
});
console.log(JSON.stringify(r, null, 1));
// Real walk-in test of the waystone: walk the hero into the rock gap on a fresh trail; the fall cine must NOT start.
const gap = await page.evaluate(async () => {
  const w = await import("/src/game/world3d/waystone.tsx");
  const l = window.__gameTest.live();
  const G = w.GAP;
  l.warpTo = { x: G.x + G.nx * 4, z: G.z + G.nz * 4 };
  return { x: G.x, z: G.z, nx: G.nx, nz: G.nz };
});
await page.waitForTimeout(3000);
await page.evaluate((G) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(G.nx, G.nz); l.camYaw = l.yaw; }, gap);
await page.waitForTimeout(800);
await page.keyboard.down("w");
await page.waitForTimeout(2600);
await page.keyboard.up("w");
let way;
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(1000);
  way = await page.evaluate(() => { const l = window.__gameTest.live(); return { realm: l.realm, cine: l.cine?.kind ?? null, phase: l.cine?.phase ?? null, x: Math.round(l.x), z: Math.round(l.z), hole: l.wayHoleOpen }; });
  if (way.realm === "waystone") break;
}
await page.waitForTimeout(4000);
way = await page.evaluate(() => { const l = window.__gameTest.live(); return { realm: l.realm, cine: l.cine?.kind ?? null, phase: l.cine?.phase ?? null, x: Math.round(l.x), z: Math.round(l.z), hole: l.wayHoleOpen }; });
console.log("waystone fresh", JSON.stringify(way));
await page.screenshot({ path: `${out}/waystone-fresh.jpg`, type: "jpeg", quality: 85 });
await browser.close();
