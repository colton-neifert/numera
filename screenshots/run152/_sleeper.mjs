// Run 152 SLEEPER: eyes shut asleep; woken -> talk -> lies back down where he stands (no walk-off, no slide).
import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot("low", { width: 900, height: 640 }, false);
const W = (ms) => page.waitForTimeout(ms);
const shots = [];
let K = 0;
const cam = async (name) => {
  await W(50); await page.screenshot({ path: `screenshots/run152/sleeper-${name}.jpg`, quality: 80 }); shots.push(name);
};
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.35; l.warpTo = { x: 1.2, z: -141.4 }; l.yaw = 1.75; l.camYaw = 1.75; });
await W(2500);
await L(() => { window.__gy = 0; });
const gy = await L(() => { const l = window.__gameTest.live(); return l.y ?? 0; }); await L((g) => { window.__gy = g - 0.2; }, gy);
await cam("1-asleep"); console.log("asleep", JSON.stringify(await L(() => window.__napper)));
// wake him: a bomb blast nearby
await L(() => { const l = window.__gameTest.live(); l.blast = { x: -2, z: -141, t: 0.3 }; });
await W(400); await L(() => { window.__gameTest.live().blast = null; });
await W(1800);
await L(() => { const l = window.__gameTest.live(); l.x = 1.2; l.z = -141.4; l.yaw = 1.75; l.camYaw = 1.75; });
const st = await L(() => { const l = window.__gameTest.live(); return { talking: l.talking, npc: l.talkNpc, pos: l.npcPos.napper }; });
console.log("after wake", JSON.stringify(st));
await L((p) => { window.__sl = p; }, st.pos);
await cam("2-awake-talk"); await W(700); await cam("2c-awake-talk"); await W(900); await cam("2d-awake-talk");
for (let i = 0; i < 20; i++) { const t = await L(() => window.__gameTest.live().talking); if (!t) break; if ((await page.locator("body").innerText()).includes("hear this again")) await page.keyboard.press("KeyS"); await page.keyboard.press("Space"); await W(300); if (i == 3) console.log(await page.locator("body").innerText().then(s=>s.slice(0,300).replace(/\n/g," | "))); }
console.log("talking", await L(() => window.__gameTest.live().talking));
await L(() => { const l = window.__gameTest.live(); l.yaw = 1.75; l.camYaw = 1.75; });
for (let i = 0; i < 16; i++) { const n = await L(() => window.__napper); console.log(JSON.stringify(n)); if (i % 2 === 0) await page.screenshot({ path: `screenshots/run152/sleeper-lie${i}.jpg`, quality: 80 }); await W(150); }
console.log("end pos", JSON.stringify(await L(() => window.__gameTest.live().npcPos.napper)));
console.log(errors.slice(0, 3)); await browser.close();
