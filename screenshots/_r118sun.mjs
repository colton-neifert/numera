// Run 118 copy of _r117sun.mjs writing run118/sun-*-TAG.jpg.
// Run 117: the Sun Ring. Day look from the rise, the day hint at the centre, then night at the centre: stones light
// one by one and pay out once. Logs coins, quest, lit time (game-s) and the listen lines.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const hold = (x, z, yaw, day) => L(([x, z, yaw, day]) => { const l = window.__gameTest.live(); l.god = true; l.day = day; window.__hold = [x, z, yaw, day];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; l.day = h[3]; } requestAnimationFrame(f); }; f(); } }, [x, z, yaw, day]);
const settle = async () => { for (let i = 0; i < 30; i++) { await page.waitForTimeout(1500); const d = await L(() => { const c = window.__three.camera.position, l = window.__gameTest.live(); return Math.hypot(c.x - l.x, c.z - l.z); }); if (d < 12) break; } await page.waitForTimeout(2500); };
const st = () => L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store ? window.__gameTest.store() : null; return { listen: l.listen, playT: +l.playT.toFixed(1) }; });
const ring = await L(async () => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const S = await import(ent.filter((n) => n.includes("/src/game/store.ts")).pop()); window.__S = S.useGame; const g = S.useGame.getState(); return { coins: g.coins, q: g.quests?.sunRing ?? 0 }; });
console.log("start", JSON.stringify(ring));
await hold(136, 72, yawTo(136, 72, 150, 85), 0.42); await settle();
await page.screenshot({ path: `screenshots/run118/sun-day-${process.env.TAG || "after"}.jpg`, quality: 72 });
await hold(150, 85.6, yawTo(150, 92, 150, 80), 0.42); await page.waitForTimeout(4000);
console.log("day centre", JSON.stringify(await st()), JSON.stringify(await L(() => ({ coins: window.__S.getState().coins, q: window.__S.getState().quests?.sunRing ?? 0 }))));
await hold(154.1, 96.3, yawTo(154.1, 96.3, 150, 85), 0.7); await settle();
await page.screenshot({ path: `screenshots/run118/sun-night-unlit-${process.env.TAG || "after"}.jpg`, quality: 72 });
const t0 = (await st()).playT;
await hold(150, 85.4, yawTo(154.1, 96.3, 150, 85), 0.7);
let t1 = null; for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); const q = await L(() => window.__S.getState().quests?.sunRing ?? 0); if (q) { t1 = (await st()).playT; break; } }
console.log("night centre", JSON.stringify(await st()), "lit after game-s", t1 === null ? "never" : (t1 - t0).toFixed(1), JSON.stringify(await L(() => ({ coins: window.__S.getState().coins, q: window.__S.getState().quests?.sunRing ?? 0 }))));
await hold(154.4, 97.2, yawTo(154.4, 97.2, 150, 85), 0.7); await page.waitForTimeout(6000);
await page.screenshot({ path: `screenshots/run118/sun-night-lit-${process.env.TAG || "after"}.jpg`, quality: 72 });
await browser.close();
