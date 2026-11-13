// Run 197: walk into a Field temple door, then walk back out; prints where the hero lands (should be in front of the
// same door). node scripts/door-roundtrip.mjs [worlds]
import { chromium } from "playwright";
const ws = (process.argv[2] || "lake,grove").split(",");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.evaluate(() => window.__gameTest.set({ worldsCleared: ["crater", "marsh", "cavern", "keep", "grove", "ridge", "lake", "grave", "waste", "echo", "spire", "fen", "hollow", "vault"], gems: { emerald: true, ruby: true, sapphire: true } }));
let bad = 0;
for (const w of ws) {
  const door = await page.evaluate(async (w) => {
    const v = await import("/src/game/world3d/village.tsx");
    const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w);
    const p = v.mouthFront(m, 3.2); const l = window.__gameTest.live();
    l.warpTo = { x: p.x, z: p.z }; l.yaw = v.mouthYaw(m) + Math.PI; // face the door
    return { x: m.x, z: m.z, front: v.mouthFront(m, 3.6) };
  }, w);
  await page.waitForTimeout(2000);
  // Step the hero up to the doorway "walking" (the trigger wants speed > 0.6 within 0.9 m of the door).
  let inside = false;
  for (let i = 0; i < 40 && !inside; i++) {
    await page.evaluate(([w, k]) => { const l = window.__gameTest.live(); if (l.roomWarp) return; const t = Math.max(0, 3.2 - k * 0.25); return import("/src/game/world3d/village.tsx").then((v) => { const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); const p = v.mouthFront(m, t); l.x = p.x; l.z = p.z; l.speed = 2.2; }); }, [w, i]);
    await page.waitForTimeout(120);
    inside = await page.evaluate((w) => window.__gameTest.get().world === w, w);
  }
  if (!inside) { console.log(w, "FAIL did not enter", JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, near: l.nearGate }; }))); bad++; continue; }
  await page.waitForTimeout(3500);
  // stand on the temple's exit facing out
  await page.evaluate(async (w) => {
    const l = window.__gameTest.live();
    const mod = await import("/src/game/world3d/dungeon.ts").catch(() => null);
    void mod; l.yaw = Math.PI; l.speed = 0;
  }, w);
  const gate = await page.evaluate(() => window.__gameGate?.() ?? null);
  void gate;
  // walk backwards toward +z until we leave
  let out = false;
  for (let i = 0; i < 70 && !out; i++) {
    await page.evaluate((k) => { const l = window.__gameTest.live(); if (l.roomWarp) return; l.x = 0; l.z = 21.4 + Math.min(0.8, (k % 9) * 0.1); l.yaw = Math.PI; }, i);
    await page.waitForTimeout(250);
    out = await page.evaluate(() => window.__gameTest.get().world === "meadow");
  }
  await page.waitForTimeout(2500);
  const pos = await page.evaluate(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: +l.x.toFixed(1), z: +l.z.toFixed(1) }; });
  const d = Math.hypot(pos.x - door.front.x, pos.z - door.front.z);
  console.log(w, out ? "OUT" : "STILL-IN", JSON.stringify(pos), "door", door.x, door.z, "front", door.front.x.toFixed(1), door.front.z.toFixed(1), "dist", d.toFixed(1));
  if (!out || d > 4) bad++;
}
console.log("RESULT", bad ? "fail" : "ok");
await browser.close();
