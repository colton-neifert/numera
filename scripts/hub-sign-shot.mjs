// Shoots each Field exit signpost + opening from the field side. Usage: node scripts/hub-sign-shot.mjs <outDir> [ids]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] || "screenshots/run192"; mkdirSync(out, { recursive: true });
const ids = (process.argv[3] || "north,east,south,west,ne,nw,se,deer,secret,lake,dunes,castle").split(",");
const RC = JSON.parse(process.env.RC || "{\"x\":0,\"z\":0}");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__gameTest?.live?.() && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(4000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
for (const id of ids) {
  const info = await page.evaluate(async ([id, RC, dist, side]) => {
    const s = window.__hubSignSpot(id); const live = window.__gameTest.live();
    let rx = s.x - RC.x, rz = s.z - RC.z; const n = Math.hypot(rx, rz); rx /= n; rz /= n;
    const hx = s.x - rx * dist - rz * side, hz = s.z - rz * dist + rx * side;
    Object.assign(live, { x: hx, z: hz, yaw: Math.atan2(rx, rz) + Math.PI, speed: 0, day: 0.479, lock: null, hint: "", house: null });
    live.warpTo = { x: hx, z: hz };
    return { s, hx, hz, rx, rz };
  }, [id, RC, Number(process.env.DIST || 9), Number(process.env.SIDE || 0)]);
  await page.waitForTimeout(1500);
  const camInfo = await page.evaluate(([i, camy]) => {
    const live = window.__gameTest.live();
    const gh = window.__groundAt?.(i.hx, i.hz) ?? live.y;
    let cx = i.hx, cz = i.hz, cy = gh + camy;
    const lx = i.s.x + i.rx * 4, ly = gh + 1.5, lz = i.s.z + i.rz * 4;
    // keep camera outside rock: raycast from the look point toward the camera, stop short of the first hit
    const st = window.__three; let pulled = 0;
    if (st) {
      const THREE = st.camera.position.constructor; const ox = i.s.x, oy = gh + 1.5, oz = i.s.z; const o = new THREE(ox, oy, oz); const d = new THREE(cx - ox, cy - oy, cz - oz); const len = d.length(); d.normalize();
      st.raycaster.set(o, d); st.raycaster.far = len;
      const hits = st.raycaster.intersectObjects(st.scene.children, true).filter((h) => h.object.visible && h.distance > 1.5);
      const solid = hits.find((h) => h.distance < len - 0.3);
      if (solid) { const nd = Math.max(solid.distance - 0.6, 2); cx = ox + d.x * nd; cy = oy + d.y * nd; cz = oz + d.z * nd; pulled = len - nd; }
      st.raycaster.far = Infinity;
    }
    live.shotCam = { x: cx, y: cy, z: cz, lx, ly, lz };
    return { pulled };
  }, [info, Number(process.env.CAMY || 2.2)]);
  if (camInfo.pulled) console.log(id, "camera pulled in", camInfo.pulled.toFixed(1));
  await page.evaluate(() => new Promise((res) => { let k = 0; const t = () => (++k >= 6 ? res(0) : requestAnimationFrame(t)); requestAnimationFrame(t); }));
  if (process.env.PROBE) {
    const r = await page.evaluate((pts) => { const st = window.__three; const out = [];
      for (const [u, v] of pts) { st.raycaster.setFromCamera({ x: u * 2 - 1, y: 1 - v * 2 }, st.camera);
        out.push(st.raycaster.intersectObjects(st.scene.children, true).filter((h) => h.distance > 1.5).slice(0, 4).map((h) => { let n = [], o = h.object; while (o && n.length < 6) { n.push(o.name || o.type); o = o.parent; } const g = h.object.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(h.object.matrixWorld); const m = h.object.material; return (m?.type)+"#"+(m?.color?.getHexString?.())+" map="+!!m?.map+" "+n.join("<") + " bb=" + [b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].map((x) => x.toFixed(1)) + " d" + h.distance.toFixed(1); })); }
      return out; }, JSON.parse(process.env.PROBE));
    console.log("probe", id, JSON.stringify(r, null, 1));
  }
  const d = await page.evaluate(() => window.__shot());
  writeFileSync(`${out}/sign-${id}.jpg`, Buffer.from(d.split(",")[1], "base64"));
  console.log(id, JSON.stringify(info.s));
}
await browser.close();
