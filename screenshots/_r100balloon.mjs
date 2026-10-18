// Run 100: the new balloon: stills, one-balloon check, and a real ride (ticket, F at the basket, land via Gale).
import { boot } from "./_r26lib.mjs";
import { appModule, place, press, hookSfx, sfxLog } from "./_r94lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("high", { width: 1024, height: 700 });
await hookSfx(L);
await L(async (u) => { window.__grid = await import(u); }, await appModule(L, "/src/game/world3d/lush/grid.ts"));
await L(() => { window.__gameTest.live().god = true; });
const still = async (name, C, T) => { const u = await L(([C, T]) => { const st = window.__three; const cam = st.camera.clone(); cam.position.set(...C); cam.lookAt(...T); cam.far = 2600; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(st.scene, cam); return st.gl.domElement.toDataURL("image/png"); }, [C, T]); fs.writeFileSync(`screenshots/run100/${name}.png`, Buffer.from(u.split(",")[1], "base64")); };
const B = { x: 148, z: -40 };
const gy = await L(([x, z]) => window.__grid.sampleH(x, z), [B.x, B.z]);
// From Oakstead looking out (hero in town so the town is loaded).
await place(L, 2, -112, Math.PI);
await page.waitForTimeout(9000);
await still("after-balloon-town", [-2, 6.6 - 4.5 + (await L(() => window.__grid.sampleH(-2, -94))) , -94], [2.2, 8, -120]);
await still("after-from-oakstead", [2, (await L(() => window.__grid.sampleH(2, -112))) + 5, -112], [B.x, gy + 6, B.z]);
// At the balloon.
await place(L, B.x + 2, B.z + 9, 0);
await page.waitForTimeout(9000);
const info = await L(([x, z]) => {
  const l = window.__gameTest.live(); let n = 0; window.__three.scene.traverse((o) => { if (o.type === "Group" && Math.abs(o.position.x - l.balloonX) < 1e-3 && Math.abs(o.position.z - l.balloonZ) < 1e-3) n++; });
  const npcs = window.__controlsTest.getNpcs?.() ?? [];
  const gale = (Array.isArray(npcs) ? npcs : Object.values(npcs)).find?.((p) => p.id === "gale");
  return { balloonAt: [l.balloonX, l.balloonZ], groupsAtBalloon: n, gale: gale ? [gale.x, gale.z] : null };
}, [B.x, B.z]);
console.log("info", JSON.stringify(info));
await still("after-balloon-close", [B.x + 9, gy + 4.5, B.z + 9], [B.x, gy + 4.5, B.z]);
await still("after-balloon-basket", [B.x + 3.2, gy + 2.6, B.z + 2.6], [B.x, gy + 1.4, B.z]);
await still("after-balloon-far", [B.x - 34, gy + 5, B.z + 22], [B.x, gy + 5, B.z]);
// Ride: paid ticket, walk to the basket, F.
await L(() => { window.__gameTest.live().balloonTicket = true; });
await place(L, B.x, B.z + 1.0, 0);
await page.waitForTimeout(1500);
const hint = await L(() => window.__gameTest.live().hint);
await sfxLog(L, true);
await press(page, "KeyF");
await page.waitForTimeout(6000);
const ride = await L(() => { const l = window.__gameTest.live(); return { ride: l.balloonRide, h: +l.balloonH.toFixed(1), y: +l.y.toFixed(1), x: +l.x.toFixed(1), z: +l.z.toFixed(1) }; });
console.log("hint", hint, "ride", JSON.stringify(ride), (await sfxLog(L, true)).map((e) => e.k).join(" "));
const r = await L(() => { const l = window.__gameTest.live(); return [l.x, l.y, l.z]; });
await still("after-balloon-ride", [r[0] + 9, r[1] + 3, r[2] + 9], [r[0], r[1] + 2.5, r[2]]);
await page.screenshot({ path: "screenshots/run100/after-balloon-ride-game.png" });
// Land: talk to Gale (F) and pick "Land here.".
await press(page, "KeyF");
await page.waitForTimeout(3000);
let landed = false;
for (let i = 0; i < 6 && !landed; i++) {
  const b = page.getByText("Land here.", { exact: true });
  if (await b.count()) { await b.first().click(); landed = true; break; }
  await press(page, "KeyF"); await page.waitForTimeout(1500);
}
await page.waitForTimeout(3000);
console.log("landPick", landed, JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { ride: l.balloonRide, at: [+l.balloonX.toFixed(1), +l.balloonZ.toFixed(1)] }; })));
await page.screenshot({ path: "screenshots/run100/after-balloon-landed-game.png" });
await browser.close();
