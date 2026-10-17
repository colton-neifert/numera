import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 700 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; } await page.screenshot({ path: "screenshots/run61/viewer-open.png" });
const r = await L(() => { const s = window.__viewScene; if (!s) return "no scene"; const names = {}; let meshes = 0; s.traverse((o) => { if (o.isMesh) meshes++; if (o.name) names[o.name] = (names[o.name] || 0) + 1; }); return { meshes, names }; });
console.log(JSON.stringify(r), errors.slice(0, 2));
await browser.close();
