// Run 117: hush tree fade check. Hold the hero at the pool bank, read camera, the trees near the cam-hero line and their fade.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const yaw = Math.atan2(-(-200 + 198), -(-200 + 246));
await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42;
  const f = () => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = yaw; l.camYaw = yaw; l.speed = 0; requestAnimationFrame(f); }; f(); }, [-198, -246, yaw]);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(2000); const d = await L(() => { const h = window.__hushFade, l = window.__gameTest.live(); return Math.hypot(h.fade.cam[0] - l.x, h.fade.cam[1] - l.z); }); if (d < 14) break; }
await page.waitForTimeout(3000);
const r = await L(() => { const h0 = window.__hushFade; const c = { x: h0.fade.cam[0], y: 0, z: h0.fade.cam[1] }; const l = window.__gameTest.live(); const h = window.__hushFade;
  const out = h.trunks.map((p, i) => ({ i, x: +p.x.toFixed(1), z: +p.z.toFixed(1), d: +Math.hypot(p.x - l.x, p.z - l.z).toFixed(1), f: +h.fade.t[i].toFixed(2), fc: +h.fade.c[i].toFixed(2) })).filter((o) => o.d < 12);
  return { cam: [c.x.toFixed(1), c.y.toFixed(1), c.z.toFixed(1)], hero: [l.x, l.z], near: out, faded: [...h.fade.t].filter((f) => f < 0.99).length }; });
console.log(JSON.stringify(r));
await page.screenshot({ path: `screenshots/run117/fade-bank-${process.env.TAG || "after"}.jpg`, quality: 72 });
await browser.close();
