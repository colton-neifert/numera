import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot("low", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
const S = (n) => page.screenshot({ path: `/workspace/numera/screenshots/run152/${n}.jpg`, quality: 80 });
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(1), ride: l.balloonRide, map: l.balloonMap, fly: l.balloonFlying, t: +l.balloonAirT.toFixed(1), bx: +l.balloonX.toFixed(1) }; });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: l.balloonX + 1.0, z: l.balloonZ }; }); await W(5000);
await L(() => { const l = window.__gameTest.live(); l.balloonTicket = true; l.x = l.balloonX + 1.0; l.z = l.balloonZ; });
await page.keyboard.press("KeyF"); await W(600);
console.log("boarded", JSON.stringify(await st()));
await S("b1-map-open"); await W(2500); await S("b2-map-zoomed");
console.log("map visible", await page.locator('[data-testid="balloon-map"]').count());
// walking does nothing
const p0 = await st(); await page.keyboard.down("KeyW"); await W(800); await page.keyboard.up("KeyW"); console.log("walk in basket", JSON.stringify(p0), "->", JSON.stringify(await st()));
await page.click('[data-stop="oak"]'); await W(300);
for (let i = 0; i < 140; i++) { await W(500); const s = await st(); if (i % 15 === 0) console.log(JSON.stringify(s), "aggro", await L(() => window.__gameTest.live().aggroIds.size)); if (i === 6) await S("b3-flying"); if (!s.ride) { console.log("landed", JSON.stringify(s)); break; } }
await W(800); await S("b4-landed");
console.log(errors.slice(0, 3).join("\n")); await browser.close();
