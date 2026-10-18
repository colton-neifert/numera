// Run 110: grab-pull on meadow stone mb with the sword held: sheath/draw sound counts while F is held and the
// hero backs off (with a pause mid-pull), then F released.
import { boot } from "../_r26lib.mjs";
const { browser, page, L, errors } = await boot("high", { width: 400, height: 300 });
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts"));
  window.__gameTest.set({ hasSword: true });
  const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: -87.4, z: 42.75 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.speed = 0; l.holding = "sword"; window.__sfxCount = {}; });
await page.waitForTimeout(800);
const r = await L(async () => {
  const l = window.__gameTest.live(), ts = window.__inp.touchState; const log = [];
  const raf = () => new Promise((r) => requestAnimationFrame(r));
  ts.talkHeld = true;
  for (let i = 0; i < 34; i++) { ts.stickY = i < 3 ? 0 : i < 14 ? 0.6 : i < 20 ? 0 : 0.6; if (i === 28) ts.talkHeld = false; await raf();
    const c = window.__sfxCount || {}; log.push([i, l.pulling ? "P" : "-", c.sheath || 0, c.draw || 0, l.holding]); }
  ts.stickY = 0; ts.talkHeld = false; return log;
});
console.log(JSON.stringify(r)); console.log("errors", errors.slice(0, 2));
await browser.close();
