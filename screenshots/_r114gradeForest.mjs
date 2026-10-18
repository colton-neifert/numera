// Run 114: the hush wood grade, free camera (a teleported hero lands inside the bowl's steep walls, so the chase
// camera can't frame it). Hero held at (-200,-222) for the region weight; camera from the east rim onto the pool.
import { boot } from "./_r26lib.mjs";
import { burst } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 640, height: 480 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; const f = () => { const l = window.__gameTest.live(); l.x = -200; l.z = -222; l.speed = 0; requestAnimationFrame(f); }; f(); });
await page.waitForTimeout(9000);
const y = await L(async () => { const f = await import("/src/game/world3d/field.ts"); return [f.heightAt(-176, -214), f.heightAt(-206, -228)]; });
const C = [-176, y[0] + 5, -214], T = [-210, y[1] + 1, -230];
const shots = await burst(L, C, T, 2, 400);
fs.writeFileSync(`screenshots/run114/grade-forest-${TAG}.jpg`, Buffer.from(shots[1].split(",")[1], "base64"));
console.log(TAG, "forest cam", C.map((v) => v.toFixed(1)).join(","), "fog", await L(() => "#" + window.__scene.fog.color.getHexString() + " " + Math.round(window.__scene.fog.near) + "-" + Math.round(window.__scene.fog.far)));
await browser.close();
