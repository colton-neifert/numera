// Run 114: marsh reeds sway. High graphics (the biome dress only draws there), enter the marsh, sample the reed
// groups' lean twice, 2 s apart, and shoot them.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
await L(() => window.__gameTest.enter("marsh"));
await page.waitForFunction(() => window.__gameTest.get().world === "marsh" && !window.__gameTest.live().roomWarp, null, { timeout: 90000 }).catch(() => {});
await L(() => { const l = window.__gameTest.live(); l.god = true; l.x = 0; l.z = 12; l.yaw = Math.PI; });
await page.waitForTimeout(6000);
const lean = () => L(() => { const r = []; window.__scene.traverse((o) => { if (o.isGroup && o.children.length === 3 && o.children.every((c) => c.geometry?.type === "CylinderGeometry" && c.geometry.parameters.radiusTop === 0.03)) r.push(o.rotation.z.toFixed(3)); }); return r; });
const a = await lean(); await page.waitForTimeout(2000); const b = await lean();
console.log("reeds", a.length, "lean z t0", a.slice(0, 6).join(","), "t1", b.slice(0, 6).join(","), "moved", a.filter((v, i) => v !== b[i]).length);
await page.screenshot({ path: "screenshots/run114/reeds.jpg", quality: 70 });
await browser.close();
