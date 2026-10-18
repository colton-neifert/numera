// Run 100: ride and land the moved balloon with real input (F at the basket, F to Gale, click "Land here.").
import { boot } from "./_r26lib.mjs";
import { place, press } from "./_r94lib.mjs";
const { browser, page, L } = await boot("high", { width: 1024, height: 700 });
await L(() => { const l = window.__gameTest.live(); l.god = true; window.__gameTest.set({ coins: 50 }); });
await place(L, 148, -31, 0);
await page.waitForTimeout(9000);
const st = () => L(() => { const l = window.__gameTest.live(); const s = window.__gameTest.store(); return { ride: l.balloonRide, ticket: l.balloonTicket, h: +l.balloonH.toFixed(1), at: [+l.balloonX.toFixed(1), +l.balloonZ.toFixed(1)], hero: [+l.x.toFixed(1), +l.y.toFixed(1), +l.z.toFixed(1)], coins: s.coins, talking: l.talking, nearNpc: l.nearNpc }; });
const quiz = async () => { if (await L(() => Boolean(window.__gameTest.store().doorQuiz))) { await L(() => window.__gameTest.quiz(true)); await page.waitForTimeout(4000); } };
const clickText = async (t, tries = 10) => { for (let i = 0; i < tries; i++) { await quiz(); const b = page.getByText(t, { exact: true }); if (await b.count()) { await b.first().click(); return true; } await page.waitForTimeout(1200); await press(page, "KeyF"); } return false; };
// Pay Gale for real.
await place(L, 150.2, -37.4, Math.PI * 0.8);
await page.waitForTimeout(2500);
console.log("at gale", JSON.stringify(await st()));
await press(page, "KeyF");
const paid = await clickText("Pay eight rupees.");
await page.waitForTimeout(2500);
for (let i = 0; i < 8 && (await st()).talking; i++) { const no = page.getByText("No", { exact: true }); const d = page.locator(".dialog-box"); if (await no.count()) await no.first().click(); else if (await d.count()) await d.first().click(); await page.waitForTimeout(1200); }
await page.screenshot({ path: "/tmp/r100paid.png" }); console.log((await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 500));
console.log("paid", paid, JSON.stringify(await st()));
// Board.
await place(L, 148, -39.2, 0);
await page.waitForTimeout(2000);
await press(page, "KeyF");
await page.waitForTimeout(8000);
console.log("riding", JSON.stringify(await st()));
// Fly a bit (hold W), then land via Gale.
await page.keyboard.down("KeyW"); await page.waitForTimeout(3000); await page.keyboard.up("KeyW");
await press(page, "KeyF");
const land = await clickText("Land here.");
await page.waitForTimeout(3000);
for (let i = 0; i < 8 && (await st()).talking; i++) { const no = page.getByText("No", { exact: true }); const d = page.locator(".dialog-box"); if (await no.count()) await no.first().click(); else if (await d.count()) await d.first().click(); await page.waitForTimeout(1200); }
console.log("landed", land, JSON.stringify(await st()));
await page.screenshot({ path: "screenshots/run100/after-balloon-landed-game.png" });
await browser.close();
