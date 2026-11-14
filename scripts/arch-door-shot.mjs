// Run 197: outdoor temple doors on the Field (ARC_MOUTHS + SECRET_MOUTHS), all opened via the test store.
// node scripts/arch-door-shot.mjs OUTDIR [ids]   env DIST (m from door, default 11), SIDE (m sideways), CAMY (default 2.6)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "screenshots/run197/doors"; mkdirSync(out, { recursive: true });
const DOORS = {
  lake: [-116, -118], grave: [-80, 98], waste: [130, -52], echo: [136, 20], spire: [70, 104], fen: [-62, -46],
  hollow: [-44, 38], vault: [76, 38], grove: [-160, -70], ridge: [190, -30],
};
const ids = (process.argv[3] || Object.keys(DOORS).join(",")).split(",");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__gameTest?.live?.() && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.evaluate(() => window.__gameTest.set({ worldsCleared: ["crater", "marsh", "cavern", "keep", "grove", "ridge", "lake", "grave", "waste", "echo", "spire", "fen", "hollow", "vault"], gems: { emerald: true, ruby: true, sapphire: true } }));
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
for (const id of ids) {
  const [dx, dz] = DOORS[id];
  const dist = Number(process.env.DIST || 11), side = Number(process.env.SIDE || 0);
  // Stand between the field centre and the door, looking at the door.
  let rx = dx, rz = dz; const n = Math.hypot(rx, rz); rx /= n; rz /= n;
  const hx = dx - rx * dist - rz * side, hz = dz - rz * dist + rx * side;
  await page.evaluate(([hx, hz]) => { const l = window.__gameTest.live(); Object.assign(l, { x: hx, z: hz, speed: 0, day: 0.47, lock: null, hint: "", house: null }); l.warpTo = { x: hx, z: hz }; }, [hx, hz]);
  await page.waitForTimeout(2500);
  await page.evaluate(([hx, hz, dx, dz, camy]) => {
    const l = window.__gameTest.live(); const gh = window.__groundAt?.(hx, hz) ?? l.y; const gd = window.__groundAt?.(dx, dz) ?? gh;
    l.shotCam = { x: hx, y: gh + camy, z: hz, lx: dx, ly: gd + 2, lz: dz };
  }, [hx, hz, dx, dz, Number(process.env.CAMY || 2.6)]);
  await page.waitForTimeout(1500);
  if (process.env.PROBE) {
    const r = await page.evaluate((pts) => { const st = window.__three; const out = [];
      for (const [u, v] of pts) { st.raycaster.setFromCamera({ x: u * 2 - 1, y: 1 - v * 2 }, st.camera);
        out.push(st.raycaster.intersectObjects(st.scene.children, true).filter((h) => h.distance > 1).slice(0, 3).map((h) => { let n = [], o = h.object; while (o && n.length < 7) { n.push(o.name || o.type); o = o.parent; } return n.join("<") + " p=" + [h.point.x, h.point.y, h.point.z].map((x) => x.toFixed(1)) + " d" + h.distance.toFixed(1); })); }
      return out; }, JSON.parse(process.env.PROBE));
    console.log("probe", id, JSON.stringify(r, null, 1));
  }
  await page.screenshot({ path: `${out}/door-${id}${side ? "-s" + side : ""}.jpg`, type: "jpeg", quality: 88 });
  console.log(id, await page.evaluate(() => { const l = window.__gameTest.live(); return JSON.stringify({ x: l.x.toFixed(1), z: l.z.toFixed(1), nearGate: l.nearGate, hint: l.hint }); }));
}
await browser.close();
