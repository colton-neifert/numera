// Run 132: per-temple ambience sample. WORLDS=a,b TAG=x SEC=24 -> one JSON line per temple on stdout:
// music theme, temple drone (gain/Hz/band) and the one-shot accents fired (from the DEV __ambShots log).
import { boot } from "./_r26lib.mjs";
const WORLDS = (process.env.WORLDS || "cavern,marsh,grove,crater,lake,grave,waste,echo,ridge,spire,fen,hollow,vault").split(",");
const SEC = +(process.env.SEC || 24);
const { browser, page, L, errors } = await boot("high", { width: 480, height: 360 });
await page.mouse.click(240, 180).catch(() => {});
await L(() => window.__music?.unlock?.());
for (const w of WORLDS) {
  await L((w) => window.__gameTest.enter(w), w);
  await page.waitForFunction((w) => window.__gameTest.get().currentWorld === w, w, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(6000);
  await L(() => { window.__ambShots = []; window.__music?.unlock?.(); });
  await page.waitForTimeout(SEC * 1000);
  const r = await L(() => {
    const d = window.__music?.debug?.() ?? {};
    const a = window.__amb ?? {};
    const tally = {};
    for (const s of window.__ambShots ?? []) { const k = s.split(":")[0]; tally[k] = (tally[k] || 0) + 1; }
    return { theme: d.theme, bed: d.bed, ctx: d.ctx, drone: a.drone, droneHz: a.droneHz, droneBand: a.droneBand, shots: tally };
  });
  console.log(JSON.stringify({ world: w, ...r }));
}
console.log("errors", errors.length, JSON.stringify(errors.slice(0, 2)));
await browser.close();
