// Run 118: the Lookout cairn and the Hollow Oak. Shots from the approach, then step onto each spot: coins, quests,
// secret keys, listen lines. TAG names the shots.
import { boot } from "./_r26lib.mjs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
await L(async () => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const S = await import(ent.filter((n) => n.includes("/src/game/store.ts")).pop()); window.__S = S.useGame; window.__clog = [];
  S.useGame.subscribe((s, p) => { if (s.coins !== p.coins) window.__clog.push(s.coins - p.coins); }); });
const hold = (x, z, yaw) => L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z, yaw];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; l.day = 0.42; requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
const settle = async () => { for (let i = 0; i < 30; i++) { await page.waitForTimeout(1500); const d = await L(() => { const c = window.__three.camera.position, l = window.__gameTest.live(); return Math.hypot(c.x - l.x, c.z - l.z); }); if (d < 12) break; } await page.waitForTimeout(2500); };
const state = () => L(() => { const g = window.__S.getState(); return { coins: g.coins, q: [g.quests?.lookoutCairn ?? 0, g.quests?.hollowOak ?? 0], listen: window.__gameTest.live().listen, secrets: window.__secretFound || [], deltas: window.__clog }; });
console.log("start", JSON.stringify(await state()));
await hold(-63, 126, yawTo(-63, 126, -70, 132)); await settle();
await page.screenshot({ path: `screenshots/run118/lookout-${TAG}.jpg`, quality: 72 });
await hold(-70, 130.4, yawTo(-70, 130.4, 0, -108)); await page.waitForTimeout(5000);
console.log("cairn", JSON.stringify(await state()));
await hold(56, 129, yawTo(56, 129, 45, 139)); await settle();
await page.screenshot({ path: `screenshots/run118/hollow-${TAG}.jpg`, quality: 72 });
await hold(49.1, 136.7, yawTo(49.1, 136.7, 48, 138)); await page.waitForTimeout(5000);
console.log("hollow", JSON.stringify(await state()));
await browser.close();
