// Run 397: browser check of Run 396 (swim-collect pond fish, Mossbeard's Firefly Whistle). SwiftShader Low.
// Real key presses for collect/walk; backpack Use clicked like a tap. HUD hidden only for the official shots.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run397";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errs = [];
page.on("pageerror", (e) => { errs.push(e.message); console.log("PAGEERR", e.message); });
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 90000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { window.__gameTest.live().cine = null; });
  await page.waitForTimeout(100);
}
const L = (f) => page.evaluate(f);
const st = () => L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.get(); return { x: +l.x.toFixed(1), y: +l.y.toFixed(2), z: +l.z.toFixed(1), swim: l.swim, nearFish: l.nearFish, horseCall: l.horseCall, hx: l.horseX, hz: l.horseZ, ffu: l.fireflyUntil, playT: l.playT, hint: l.hint, banner: l.banner, q: { w: g.quests.whistle, m: g.quests.mossFireflies } }; });
let hudHidden = false;
async function hideHud(on) {
  await page.evaluate((on) => {
    let s = document.getElementById("__hud397");
    if (on && !s) { s = document.createElement("style"); s.id = "__hud397"; s.textContent = `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }`; document.head.appendChild(s); }
    if (!on && s) s.remove();
    for (const el of document.querySelectorAll("button, p, label, span")) if ((el.textContent || "").trim() === "Cheats") { const t = el.parentElement || el; t.style.display = on ? "none" : ""; }
  }, on);
  hudHidden = on;
}
async function warp(x, z, yaw = 0) {
  await L(() => 0);
  await page.evaluate(([x, z, yaw]) => { const l = window.__gameTest.live(); l.house = null; l.paused = false; l.cine = null; l.mounted = false; l.speed = 0; l.yaw = yaw; l.warpTo = { x, z }; }, [x, z, yaw]);
  await page.waitForFunction(([x, z]) => { const l = window.__gameTest.live(); return !l.warpTo && Math.hypot(l.x - x, l.z - z) < 6; }, [x, z], { timeout: 20000 }).catch(() => console.log("warp slow"));
  await page.waitForTimeout(1200);
}
async function shot(name, cam) {
  if (cam) await page.evaluate((c) => { window.__gameTest.live().shotCam = c; }, cam);
  await hideHud(true);
  await page.waitForTimeout(900);
  const p = `${out}/${name}.jpg`;
  await page.screenshot({ path: p, type: "jpeg", quality: 88 });
  console.log("SHOT", p);
  await hideHud(false);
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}
await page.evaluate(() => window.__gameTest.set({ hasSword: true, hasShield: true, horseName: "Bramble", hasHorse: true }));

// ---- 1. Swim fish ----
const POND = { x: -104, z: -176, r: 9.4 };
await warp(POND.x, POND.z + 2.2, 0);
console.log("pond", JSON.stringify(await st()));
const fish0 = await L(() => window.__gameTest.get().fish ?? null);
const fishBefore = await page.evaluate(() => window.__gameTest.store ? window.__gameTest.store().fish : null);
console.log("fish before", fish0, fishBefore);
let got = false;
for (let k = 0; k < 120 && !got; k++) {
  const s = await st();
  if (s.nearFish && s.swim) {
    const lab = await page.evaluate(() => /Collect/.test(document.body.innerText));
    console.log("near fish! A label:", JSON.stringify(lab), JSON.stringify(s));
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => (window.__gameTest.store ? window.__gameTest.store().fish : null));
    const s2 = await st();
    console.log("after press fish", after, "banner", s2.banner, "talkBy", await page.evaluate(() => window.__talkBy));
    got = after != null && after > (fishBefore ?? 0);
  }
  await page.waitForTimeout(250);
}
console.log("SWIM_FISH result", got);
// Official fish shot: hero swimming with a fish beside him (camera low over the water).
await page.evaluate(() => { const l = window.__gameTest.live(); l.day = 0.3; });
{
  const s = await st();
  await shot("pond-fish-swim", { x: s.x + 2.4, y: s.y + 4.2, z: s.z + 3.4, lx: s.x - 0.5, ly: s.y - 1.2, lz: s.z - 1.2 });
  await shot("pond-fish-top", { x: -104 + 0.1, y: s.y + 11, z: -176 + 7, lx: -104, ly: s.y - 2, lz: -176 });
}

// ---- 2. Mossbeard's jar gives the whistle (walk into it with W) ----
const JAR = { x: -129.4, z: -157.2 };
await warp(JAR.x + 0.9, JAR.z - 5, Math.PI);
{ const s0 = await st(); await page.evaluate((s0) => { window.__gameTest.live().shotCam = { x: s0.x + 1.5, y: s0.y + 3, z: s0.z - 4, lx: -129.4, ly: s0.y + 0.5, lz: -157.2 }; }, s0); await page.waitForTimeout(900); await page.screenshot({ path: `${out}/_probe-jar.jpg`, type: "jpeg", quality: 80 }); await page.evaluate(() => { window.__gameTest.live().shotCam = null; }); }
await page.keyboard.down("KeyW");
for (let k = 0; k < 40; k++) { const s = await st(); if (s.q.w === 1) break; await page.waitForTimeout(150); }
await page.keyboard.up("KeyW");
let s = await st();
console.log("JAR", JSON.stringify(s));
console.log("WHISTLE_GIVEN", s.q.w === 1, s.banner);
await page.waitForTimeout(400);

// ---- 3. Blow it from the backpack (tap Firefly Whistle, tap Use) ----
async function blow() {
  await page.evaluate(() => window.__gameTest.pause());
  await page.waitForTimeout(1500);
  for (let k = 0; k < 8; k++) {
    const b = page.getByRole("button", { name: "Firefly Whistle" }).first();
    if ((await b.count()) > 0 && (await b.isVisible())) { await b.dispatchEvent("pointerdown"); break; }
    const nx = page.getByRole("button", { name: /next|›|→/i }).first();
    if ((await nx.count()) > 0) await nx.dispatchEvent("pointerdown").catch(() => {}); else await page.keyboard.press("KeyE");
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(400);
  const use = page.getByRole("button", { name: /^Use$/ }).first();
  console.log("use enabled", await use.isEnabled().catch(() => "n/a"));
  await use.dispatchEvent("pointerdown");
  await page.waitForTimeout(800);
  const r = await st();
  console.log("after blow", JSON.stringify(r), "screen", await L(() => window.__gameTest.get().screen));
  return r;
}
// Stand in open field away from the woods so the horse has a clear run.
await warp(-70, -150, 0);
await page.evaluate(() => { const l = window.__gameTest.live(); l.day = 0.72; });
s = await blow();
console.log("FIREFLIES_ON", s.ffu > s.playT, "HORSE_CALL", s.horseCall, s.hint);
await shot("whistle-fireflies", { x: s.x + 2.6, y: s.y + 2.0, z: s.z + 3.2, lx: s.x, ly: s.y + 1.1, lz: s.z });
let arrived = false;
for (let k = 0; k < 120; k++) {
  const r = await st();
  const d = Math.hypot(r.x - r.hx, r.z - r.hz);
  if (k % 10 === 0) console.log("horse d", d.toFixed(1), r.horseCall);
  if (!r.horseCall && d < 3) { arrived = true; break; }
  if (k === 6) await shot("whistle-horse-coming", { x: r.x + 3, y: r.y + 2.4, z: r.z + 4, lx: (r.x + r.hx) / 2, ly: r.y + 1, lz: (r.z + r.hz) / 2 });
  await page.waitForTimeout(300);
}
console.log("HORSE_ARRIVED", arrived);
s = await st();
await shot("whistle-horse-came", { x: s.x + 3.5, y: s.y + 2.2, z: s.z + 3.5, lx: s.hx, ly: s.y + 1, lz: s.hz });

// ---- 4. Dark hall: before vs after the whistle (no lantern) ----
await page.evaluate(() => { window.__gameTest.set({ hasLantern: false }); window.__gameTest.live().fireflyUntil = 0; window.__gameTest.enter("grave"); });
await page.waitForFunction(() => window.__gameTest.get().world === "grave", null, { timeout: 30000 });
await page.waitForTimeout(4000);
for (let i = 0; i < 4; i++) { await page.evaluate(() => { window.__gameTest.live().cine = null; }); const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(200); }
for (let i = 0; i < 6; i++) { await page.mouse.click(550, 320); await page.keyboard.press("Enter"); await page.waitForTimeout(700); }
await page.waitForTimeout(1500);
// Walk a few steps into the first hall with W.
await page.keyboard.down("KeyW"); await page.waitForTimeout(2500); await page.keyboard.up("KeyW");
s = await st();
console.log("grave", JSON.stringify(s));
const hallCam = { x: s.x + 2.5, y: s.y + 3.2, z: s.z + 4.5, lx: s.x, ly: s.y + 0.8, lz: s.z - 2 };
await shot("dark-hall-before", hallCam);
s = await blow();
console.log("HALL_FIREFLIES", s.ffu > s.playT, s.hint);
await shot("dark-hall-fireflies", hallCam);

await browser.close();
console.log("errors", errs.length);
