// Run 416 REAL sword fight vs the villager raiders (V key); based on _shot416-world.mjs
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
const st = () => page.evaluate((id) => ({ ph: window.__folk?.phase?.[id], down: window.__folk?.down?.[id], pos: window.__gameTest.live().npcPos[id], fast: window.__gameTest.live().mealFastLeft, talking: window.__gameTest.live().talking }), SITE);

await page.waitForFunction((id) => window.__folk?.phase?.[id] === "danger", SITE, { timeout: 600000, polling: 1000 });
log("danger", JSON.stringify(await st()));
await page.evaluate(() => { window.__gameTest.set({ hasSword: true, holding: "sword" }); const l = window.__gameTest.live(); l.hasSword = true; });
await page.keyboard.press("Digit1");
let t0 = Date.now(), hits = 0;
while (Date.now() - t0 < 420000) {
  const s = await page.evaluate((id) => ({ ph: window.__folk.phase[id], foes: Object.entries(window.__gameTest.live().foeTrack).filter(([k]) => k.startsWith(id)).map(([k, v]) => ({ k, x: v.x, z: v.z })), hold: window.__gameTest.live().holding }), SITE);
  if (s.ph === "saved" || s.ph === "thanked") break;
  const f = s.foes[0];
  if (!f) { await page.waitForTimeout(1000); continue; }
  await page.evaluate((f) => { const l = window.__gameTest.live(); const dx = f.x - l.x, dz = f.z - l.z; const d = Math.hypot(dx, dz) || 1; if (d > 1.6) { l.x = f.x - (dx / d) * 1.4; l.z = f.z - (dz / d) * 1.4; } l.yaw = Math.atan2(-(f.x - l.x), -(f.z - l.z)); }, f);
  if (s.hold !== "sword") await page.keyboard.press("Digit1");
  await page.keyboard.down("KeyV"); await page.waitForTimeout(120); await page.keyboard.up("KeyV"); await page.waitForTimeout(700);
  hits++;
  if (hits % 8 === 1) log("swing", hits, JSON.stringify({ hold: s.hold, ph: s.ph, foes: s.foes.length, sd: await page.evaluate(() => { const l = window.__gameTest.live(); return [l.hasSword, l.swordDrawn, l.swinging, l.holding]; }) }));
}
const after = await st();
log("after fight", JSON.stringify(after), "swings", hits, "secs", Math.round((Date.now() - t0) / 1000));
log("RESULT", after.ph === "saved" || after.ph === "thanked" ? "ok" : "FAIL", "errors", errs.length);
await browser.close();
