// Run 229: real touch flow — secret map -> rune door -> treasure room -> take the treasures.
import { chromium } from "playwright";
const out = process.argv[2] || "screenshots/run229";
const only = process.argv.slice(3);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 640 }, hasTouch: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__gameTest.store();
  for (const k of ["pipHideoutOpen", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "lakeDrainCine", "lakeDrained", "leftTown"]) g.setQuest(k, 1);
  g.openChest("pay:woods-tower-map");
  window.__gameTest.set({ hasSword: true, hasShield: true });
  const l = window.__gameTest.live(); l.day = 0.45; l.storyOpen = false;
});
await page.waitForTimeout(2000);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); const q = window.__gameTest.get().quests; return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), realm: l.realm, cine: l.cine?.kind, t: l.cine ? +l.cine.t.toFixed(2) : null, hint: l.hint, open: q.lakeDoorOpen, get: l.getItem, coins: window.__gameTest.store().coins, max: window.__gameTest.store().coinsMax }; });
const shot = async (name) => { if (only.length && !only.includes(name)) return; await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 }); console.log("wrote", name, JSON.stringify(await st())); };
const tapA = async () => {
  const bb = await page.locator('[aria-label^="A"]').first().boundingBox();
  await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
};
const warp = (x, z, yaw) => page.evaluate(([x, z, yaw]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.speed = 0; if (yaw != null) l.yaw = yaw; }, [x, z, yaw]);

// Door front: TREASURE_DOOR (-105.4, -178), yaw 0.35. 2.1 m in front.
const DY = 0.35, DX = -105.4, DZ = -178;
const fx = DX + Math.sin(DY) * 2.1, fz = DZ + Math.cos(DY) * 2.1;
await warp(fx, fz, DY);
for (let i = 0; i < 30; i++) { await page.waitForTimeout(700); const s = await st(); if (Math.abs(s.x - fx) < 0.3 && /map/i.test(s.hint || "")) break; }
await page.evaluate((y) => { window.__gameTest.live().yaw = y; }, DY);
await page.waitForTimeout(1500);
await shot("door-map-hint");
await tapA();
for (let i = 0; i < 40; i++) { await page.waitForTimeout(150); const s = await st(); if (s.cine === "lakedoor" && s.t > 1.1) break; }
await shot("door-cine-fits");
for (let i = 0; i < 60; i++) { await page.waitForTimeout(150); const s = await st(); if (s.cine === "lakedoor" && s.t > 2.9) break; }
await shot("door-cine-opening");
await page.waitForFunction(() => !window.__gameTest.live().cine, null, { timeout: 30000 });
await page.waitForTimeout(1800);
await shot("door-open");
// Walk into the arch.
await warp(DX + Math.sin(DY) * 0.3, DZ + Math.cos(DY) * 0.3, DY);
await page.waitForFunction(() => window.__gameTest.live().realm === "treasure", null, { timeout: 30000 });
await page.waitForTimeout(3500);
await shot("room-enter");
// Treasures: room at (4100, 3800). Take each one with a real A tap.
const R = { x: 4100, z: 3800 };
const take = async (name, lx, lz) => {
  const sx = R.x + lx * 0.72, sz = R.z + lz * 0.72;
  await warp(sx, sz, Math.atan2(-(lx - lx * 0.72), -(lz - lz * 0.72)));
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(500); const s = await st(); if (/Tap/.test(s.hint || "")) break; }
  await page.evaluate(([lx, lz, sx, sz]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(4100 + lx - sx), -(3800 + lz - sz)); }, [lx, lz, sx, sz]);
  await page.waitForTimeout(600);
  await shot(`near-${name}`);
  await tapA();
  await page.waitForTimeout(1500);
  await shot(`got-${name}`);
  // dismiss the item card
  await page.waitForTimeout(800);
  const ok = page.getByRole("button", { name: /ok|got it|continue|close/i }).first();
  if (await ok.count()) await ok.tap({ force: true }).catch(() => {});
  else await page.touchscreen.tap(550, 320);
  await page.waitForTimeout(1200);
};
await take("rupees", 0, -4.9);
await take("shiny", -3.6, -2.2);
await take("nightfall", 3.6, -2.2);
await take("staff", -4.3, 1.4);
await take("crown", 4.3, 1.4);
await page.waitForTimeout(1500);
await warp(R.x, R.z + 1.5, Math.PI);
await page.waitForTimeout(2500);
await shot("hero-nightfall-crown");
console.log("final", JSON.stringify(await page.evaluate(() => { const q = window.__gameTest.get().quests; return { q: Object.fromEntries(Object.entries(q).filter(([k]) => /treasure|crown|lakeDoor/.test(k))), blade: window.__gameTest.live().blade, holding: window.__gameTest.live().holding }; })));
await browser.close();
