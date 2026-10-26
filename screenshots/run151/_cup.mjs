import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L } = await boot("low", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
await L(() => { window.__gameTest.set({ hasBow: true, quests: { ...(window.__gameTest.store().quests ?? {}), tonic: 1, c1: 7, c2: 2 } }); window.__gameTest.live().warpTo = { x: 60, z: 20 }; });
await W(4000);
await page.click('[data-cbtn="C-right"]'); await W(600);
console.log(await page.evaluate(() => { const b = document.querySelector('[data-cbtn="C-up"]'); const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [r.x, r.y, r.width, cs.opacity, cs.transform, b.className, top?.outerHTML.slice(0, 200)]; }));
await page.screenshot({ path: "/tmp/cu.png", clip: { x: 700, y: 0, width: 324, height: 300 } });
await browser.close();
