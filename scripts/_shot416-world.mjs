// Run 416 ALIVE_FOLK in the world: foes come for a field villager (Help me!), knock-down, rescue, talk prize, meal chip,
// then the calm chore with a floating thought. Waits on game state (SwiftShader runs 5-8x slow).
import { chromium } from "playwright";
import { mkdirSync } from "fs";
const out = process.argv[2] || "/workspace/numera-shots-416";
const SITE = process.argv[3] || "folk-farm";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on("pageerror", (e) => { errs.push(e.message); console.log("PAGE", e.message.slice(0, 300)); });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
await page.waitForTimeout(3000);
await page.waitForFunction(() => window.__gameTest.live().playT > 1.5, null, { timeout: 600000, polling: 1000 });
log("playing");
const SITES = { "folk-farm": { x: -58, z: -46 }, "folk-wood": { x: 67, z: -148 }, "folk-south": { x: -55, z: -179 } };
const S = SITES[SITE];
await page.evaluate((s) => {
  const q = { ...(window.__gameTest.get().quests ?? {}) };
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) q[k] = 1;
  window.__gameTest.set({ quests: q });
  const l = window.__gameTest.live();
  l.house = null; l.cine = null; l.storyOpen = false; l.shotCam = null; l.god = true;
  l.day = ((10.5 - 6) / 24 + 1) % 1;
  l.x = s.x; l.z = s.z + 14; l.speed = 0; l.grounded = true;
}, S);
await page.waitForTimeout(8000);
await page.evaluate((s) => { const l = window.__gameTest.live(); if (Math.hypot(l.x - s.x, l.z - s.z - 14) > 3) { l.x = s.x; l.z = s.z + 14; } }, S);
log("at site", JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z }; })));
const hide = () => page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"], div:has(> canvas[data-testid="minimap"]), div:has(> div > canvas[data-testid="minimap"]) { display: none !important; }` }).catch(() => {});
const frame = async (name, back = 6.5, up = 2.0, side = 2.2, hud = false) => {
  // Run 417: Tobin's spot sits in a pocket with a cliff ~10 m east and ~14 m north. When he runs/flees south (to
  // z ~ -154) an east-side camera (offset +7,-3) lands on top of the east cliff (height 8) and fills the frame with
  // green cliff (Run 417 folk-wood help/down/thanks/hud-check). A south-west camera (-7,+7) is on flat ground in
  // both places, and the cliff behind him is ~17-23 m away.
  if (SITE === "folk-wood") { side = -7; back = 7; }
  await page.evaluate(([id, back, up, side]) => {
    const l = window.__gameTest.live();
    const p = l.npcPos[id];
    const gy = l.y;
    l.shotCam = { x: p.x + side, y: gy + up, z: p.z + back, lx: p.x, ly: gy + 1.0, lz: p.z };
  }, [SITE, back, up, side]);
  await page.waitForTimeout(2500);
  const tag = hud ? null : await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"], div:has(> canvas[data-testid="minimap"]), div:has(> div > canvas[data-testid="minimap"]) { display: none !important; }` });
  await page.screenshot({ path: `${out}/${name}.png`, timeout: 150000 });
  if (tag) await tag.evaluate((n) => n.remove());
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
  log("shot", name);
};
const st = () => page.evaluate((id) => ({ ph: window.__folk?.phase?.[id], down: window.__folk?.down?.[id], pos: window.__gameTest.live().npcPos[id], roast: window.__gameTest.store().pantry?.roastMeat ?? 0, fast: window.__gameTest.live().mealFastLeft, talking: window.__gameTest.live().talking }), SITE);
// shot mode: down mode - wait for the knock-down and shoot it from 3 open angles, then stop.
if (process.argv[4] === "down") {
  try { await page.waitForFunction((id) => (window.__folk?.down?.[id] ?? 0) > 0.4, SITE, { timeout: 400000, polling: 150 }); } catch { log("no knock seen"); }
  const views = [[7, 2.6, 3], [-7, 2.6, 4], [2, 3.2, -8]];
  for (let i = 0; i < views.length; i++) {
    try { await page.waitForFunction((id) => (window.__folk?.down?.[id] ?? 0) > 0.3, SITE, { timeout: 120000, polling: 150 }); } catch {}
    await frame(`${SITE}-down-${i}`, ...views[i]);
  }
  log("RESULT down done", "errors", errs.length);
  await browser.close();
  process.exit(0);
}
// calm mode: no raid (foes already beaten), just chores + thoughts out loud.
if (process.argv[4] === "calm") {
  await page.evaluate((id) => {
    const d = window.__gameTest.get().defeated ?? {};
    const q = { ...(window.__gameTest.get().quests ?? {}), [`folk-${id}`]: 1 };
    window.__gameTest.set({ defeated: { ...d, meadow: [...(d.meadow ?? []), `${id}-f0`, `${id}-f1`] }, quests: q });
  }, SITE);
  await page.evaluate((s) => { const l = window.__gameTest.live(); l.x = s.x + 5; l.z = s.z + 6; }, S);
  await page.waitForTimeout(20000);
  log("calm", JSON.stringify(await st()));
  const views = [[7, 2.0, 0.5], [-5, 1.7, -3], [1, 1.8, -6]];
  for (let i = 0; i < views.length; i++) {
    await page.evaluate((id) => { window.__folk.nudge[id] = 1; }, SITE);
    await page.waitForTimeout(1500);
    await frame(`${SITE}-calm-${i}`, ...views[i]);
    await page.waitForTimeout(25000);
  }
  log("RESULT calm done", "errors", errs.length);
  await browser.close();
  process.exit(0);
}
// 1) danger
await page.waitForFunction((id) => window.__folk?.phase?.[id] === "danger", SITE, { timeout: 600000, polling: 1000 });
log("danger", JSON.stringify(await st()));
await page.waitForTimeout(4000);
await frame(`${SITE}-help`, 7.5, 2.4, 3);
// 2) knock-down
try {
  await page.waitForFunction((id) => (window.__folk?.down?.[id] ?? 0) > 0.6, SITE, { timeout: 300000, polling: 200 });
  await frame(`${SITE}-down`, 6, 2.0, 2.5);
} catch { log("no knock seen"); }
// 3) beat the foes (dev shortcut: mark defeated; the real sword path is the existing strikeFoe code)
await page.evaluate((id) => {
  const d = window.__gameTest.get().defeated ?? {};
  window.__gameTest.set({ defeated: { ...d, meadow: [...(d.meadow ?? []), `${id}-f0`, `${id}-f1`] } });
}, SITE);
await page.waitForFunction((id) => window.__folk?.phase?.[id] === "saved", SITE, { timeout: 300000, polling: 1000 });
await page.evaluate((s) => { const l = window.__gameTest.live(); const p = l.npcPos[s]; l.x = p.x + 0.6; l.z = p.z + 4.5; }, SITE);
await page.waitForTimeout(6000);
await frame(`${SITE}-thanks`, 7, 2.2, -2.5);
// 4) talk -> prize
await page.evaluate((id) => { const l = window.__gameTest.live(); const p = l.npcPos[id]; l.x = p.x; l.z = p.z + 2; l.pendingTalk = id; }, SITE);
await page.waitForFunction(() => window.__gameTest.live().talking, null, { timeout: 120000 });
for (let i = 0; i < 14 && (await st()).talking; i++) {
  const box = await page.evaluate(() => { const l = window.__gameTest.live(); return { line: l.talkLine, npc: l.talkNpc, txt: (document.body.innerText || "").slice(-160).replace(/\s+/g, " ") }; });
  log("talk", i, JSON.stringify(box));
  await page.keyboard.down("Space"); await page.waitForTimeout(400); await page.keyboard.up("Space");
  await page.waitForTimeout(2500);
}
await page.waitForTimeout(3000);
const after = await st();
log("after talk", JSON.stringify(after));
await frame(`${SITE}-hud-check`, 7, 2.2, 0, true);
// 5) calm chores + a thought
await page.evaluate((s) => { const l = window.__gameTest.live(); l.x = s.x + 8; l.z = s.z + 9; }, S);
await page.waitForTimeout(40000);
await frame(`${SITE}-chore-a`, 5.5, 1.8, 2.5);
await page.waitForTimeout(30000);
await frame(`${SITE}-chore-b`, 5.5, 1.8, -2.5);
const GIFT = { "folk-farm": "meal", "folk-wood": "roast", "folk-south": "meal" }[SITE];
// Run 417: Tobin (folk-wood) gives 2 Roast Meats, not the speed meal, so check the gift that fits the site.
const prize = GIFT === "roast" ? after.roast >= 2 : after.fast > 200;
log("RESULT", after.ph === "thanked" && prize ? "ok" : "FAIL", "gift", GIFT, "errors", errs.length);
await browser.close();
