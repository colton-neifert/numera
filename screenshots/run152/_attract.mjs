// Run 152: the title attract video, recorded from the real game, frame-stepped at 24 fps (r3f frameloop "never").
import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot(process.env.GFX || "high", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
let n = 0;
await L(() => { const st = document.createElement("style"); st.id = "clean"; st.textContent = "body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}"; document.head.appendChild(st); window.__ts = performance.now(); window.__three.get().setFrameloop("never"); });
const step = async (frames, each) => { for (let i = 0; i < frames; i++) { if (each) await each(i); await L(() => { window.__ts += 1000 / 24; window.__three.get().advance(window.__ts); }); await page.screenshot({ path: `/tmp/att/f${String(n++).padStart(4, "0")}.jpg`, quality: 85 }); } };
const settle = async (k = 40) => { for (let i = 0; i < k; i++) await L(() => { window.__ts += 1000 / 24; window.__three.get().advance(window.__ts); }); };
// 1) ride across the field
await L(() => { window.__gameTest.set({ hasHorse: true, hasSword: true, holding: "sword", hasShield: true }); const l = window.__gameTest.live(); l.god = true; l.day = 0.3; l.warpTo = { x: 70, z: -30 }; });
await settle(30);
await L(() => { const l = window.__gameTest.live(); l.horseX = l.x; l.horseZ = l.z; l.mounted = true; l.mountT = 1; l.mountPose = 1; l.yaw = Math.atan2(30, 40); l.camYaw = l.yaw; });
await settle(20);
await page.keyboard.down("KeyW"); await page.keyboard.down("ShiftLeft");
await step(120); console.log("ride", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return [l.x, l.z]; })));
await page.keyboard.up("ShiftLeft"); await page.keyboard.up("KeyW");
// 2) spin attack on a Gray Fang
await L(() => { const l = window.__gameTest.live(); l.mounted = false; l.mountT = 0; l.warpTo = { x: 50, z: -46 }; }); await settle(30);
await L(() => { const l = window.__gameTest.live(); const p = l.foeTrack["meadow-e17"]; if (p) { l.x = p.x + 2; l.z = p.z; l.yaw = Math.PI / 2; } l.itemsAway = false; });
await page.keyboard.down("KeyV"); await step(62); await page.keyboard.up("KeyV"); await step(40);
console.log("spin");
// 3) grapple to a post
await L(() => { window.__gameTest.set({ holding: "sword", quests: { ...(window.__gameTest.store().quests ?? {}), hook: 1, c0: 9 } }); window.__gameTest.live().warpTo = { x: 62, z: 50 }; }); await settle(30);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; });
await page.keyboard.press("Digit3"); await settle(6); await L(() => { window.__gameTest.live().yaw = 0; });
await step(24); await page.keyboard.press("Digit3"); await step(40);
console.log("hook");
// 4) balloon
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: l.balloonX + 1, z: l.balloonZ }; }); await settle(30);
await L(() => { const l = window.__gameTest.live(); l.balloonTicket = true; l.x = l.balloonX + 1; l.z = l.balloonZ; });
await page.keyboard.press("KeyF"); await settle(4);
await L(() => { document.getElementById("clean").remove(); });
await page.click('[data-stop="oak"]', { force: true });
await L(() => { const st = document.createElement("style"); st.id = "clean"; st.textContent = "body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}"; document.head.appendChild(st); });
await step(150);
console.log("frames", n, errors.slice(0, 3).join("\n")); await browser.close();
