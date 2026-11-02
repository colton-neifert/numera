// Run 175 HOOK_AIM: the grapple held out in front, laser from the hook tip to a small dot; nothing in range = no laser.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/hook"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2500);
const shots = [
  // post at (86, 4): stand 9 m south, face north (-z)
  { n: "warm", x: 86, z: 13, yaw: 0, cam: [1.8, 1.9, -2.6] },
  { n: "on-post-close", x: 86, z: 13, yaw: 0, cam: [1.4, 1.6, 0.9], look: 0.6 },
  { n: "on-post", x: 86, z: 13, yaw: 0, cam: [1.8, 1.9, -2.6] },
  // open field, facing away from the post: nothing within 22 m
  { n: "out-of-range", x: 86, z: 13, yaw: -Math.PI / 2, cam: [1.8, 1.9, -2.6] },
];
const res = [];
for (const s of shots) {
  await p.evaluate((s) => {
    const l = window.__gameTest.live();
    window.__gameTest.set({ holding: "hook" }); l.x = s.x; l.z = s.z; l.yaw = s.yaw; l.holding = "hook"; l.itemsAway = false; l.shotCam = null;
  }, s);
  await p.waitForTimeout(2500);
  const st = await p.evaluate((s) => {
    const l = window.__gameTest.live();
    l.yaw = s.yaw;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    l.shotCam = { x: l.x + rx * s.cam[0] + fx * s.cam[2], y: l.y + s.cam[1], z: l.z + rz * s.cam[0] + fz * s.cam[2], lx: l.x + fx * (s.look ?? 3), ly: l.y + 1.25, lz: l.z + fz * (s.look ?? 3) };
    const a = window.__hookshot.hookAim();
    return { d: +a.d.toFixed(2), wood: a.wood };
  }, s);
  await p.waitForTimeout(3500);
  const vis = await p.evaluate(() => {
    const sc = window.__scene; const tip = sc.getObjectByName("heroHookTip"); const v = { tip: null, laser: null };
    if (tip) { const w = tip.getWorldPosition(new tip.position.constructor()); v.tip = [w.x, w.y, w.z].map((n) => +n.toFixed(2)); }
    let lasers = 0; sc.traverse((o) => { if (o.isMesh && o.visible && o.geometry?.parameters?.radiusTop === 0.008 && o.geometry?.parameters?.radialSegments === 5 && o.material?.color?.getHexString?.() === "ff1a1a") { lasers++; v.laser = [o.position.x, o.position.y, o.position.z].map((n) => +n.toFixed(2)); } });
    v.lasers = lasers; return v;
  });
  await p.screenshot({ path: `${OUT}/${s.n}.png` });
  res.push({ n: s.n, ...st, ...vis });
}
console.log(JSON.stringify(res));
console.log("errors", errs.length, errs.slice(0, 2).join(" | "));
await b.close();
