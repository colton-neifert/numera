import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot("low", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
const S = (n) => page.screenshot({ path: `/workspace/numera/screenshots/run151/${n}.jpg`, quality: 75 });
const q = () => L(() => window.__gameTest.store().quests);
await L(() => { window.__gameTest.set({ hasSword: true, hasBow: true, hasOcarina: true, quests: { ...(window.__gameTest.store().quests ?? {}), tonic: 1 } }); const l = window.__gameTest.live(); l.warpTo = { x: 60, z: 20 }; });
await W(4000);
await S("c1-empty");
// assign via the UI: tap C-right (empty) -> picker -> bottle
await page.click(`[data-cbtn="C-right"]`); await W(400); await S("c2-picker");
await page.click('[data-cpick="bottle"]'); await W(200);
await page.click('[data-cbtn="C-down"]'); await W(300); await page.click('[data-cpick="bow"]'); await W(300);
console.log("slots", JSON.stringify(await q()));
await page.click('[data-cbtn="C-right"]'); await W(500);
console.log("holding", await L(() => [window.__gameTest.live().holding, window.__gameTest.live().itemsAway]));
await S("c3-assigned");
// swish with nothing
await page.keyboard.press("Digit4"); await W(300);
console.log("hint", await L(() => window.__gameTest.live().hint));
// heart drop at feet
await L(() => { const l = window.__gameTest.live(); l.drops.push({ id: "tH", kind: "heart", x: l.x + 1.2, y: l.y, z: l.z, n: 1 }); });
await page.keyboard.press("Digit4"); await W(400);
console.log("after heart", (await q()).bottleIn, await L(() => window.__gameTest.live().hint));
await S("c4-heart");
// die
await L(() => { window.__gameTest.store().hurtField(99, true); });
for (const t of [0.4, 1.2, 1.75, 2.1]) {
  await L((t) => { window.__gameTest.live().reviveT = t; }, t);
  await W(60); await S(`c5-revive-${t}`);
}
await W(1500);
console.log("after revive", await L(() => { const s = window.__gameTest.store(); const l = window.__gameTest.live(); return [s.hp, l.reviveT, l.passedOut, s.quests.bottleIn]; }));
// fish
await L(() => { window.__gameTest.live().warpTo = { x: 77.6, z: 8 }; }); await W(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = Math.PI / 2; });
await page.keyboard.press("Digit4"); await W(300); await page.keyboard.press("Digit4"); await W(400);
console.log("fish", (await q()).bottleIn, await L(() => window.__gameTest.live().hint));
console.log(errors.slice(0, 3).join("\n")); await browser.close();
