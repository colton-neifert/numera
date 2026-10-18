// node screenshots/run137/_talkcam.mjs TAG — talk camera framing at iPad 1024x768, iPad Pro 1366x1024 (touch) and desktop 1440x900.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const sizes = (process.env.SIZES || "1024x768t,1366x1024t,1440x900").split(",");
const npcId = process.env.NPC || "fern";
for (const sz of sizes) {
  const [w, h] = sz.replace("t", "").split("x").map(Number);
  const { browser, page, errors, L } = await boot("low", { width: w, height: h }, sz.endsWith("t"));
  if (process.env.TC) await L((tc) => { window.__talkCam = JSON.parse(tc); }, process.env.TC);
  await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
  await page.waitForTimeout(9000);
  await L((id) => { const sc = window.__three.scene; const o = sc.getObjectByName("npc-" + id); const V = sc.position.constructor; const p = o.getWorldPosition(new V()); window.__gameTest.live().warpTo = { x: p.x + 1.2, z: p.z + 0.5 }; }, npcId);
  await page.waitForTimeout(4000);
  await L((id) => { window.__gameTest.live().pendingTalk = id; }, npcId);
  await page.waitForTimeout(+(process.env.WAIT || 9000));
  const m = await L((id) => {
    const { scene, camera } = window.__three; const V = scene.position.constructor; const l = window.__gameTest.live();
    const ndc = (x, y, z) => { const v = new V(x, y, z).project(camera); return [+v.x.toFixed(2), +v.y.toFixed(2)]; };
    const box = (o) => { let lo = [9, 9], hi = [-9, -9]; o.updateWorldMatrix(true, true); o.traverse((q) => { if (!q.isMesh || !q.visible) return; q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox; for (const cx of [b.min.x, b.max.x]) for (const cy of [b.min.y, b.max.y]) for (const cz of [b.min.z, b.max.z]) { const v = new V(cx, cy, cz).applyMatrix4(q.matrixWorld); const p = v.project(camera); if (p.z > 1) continue; lo = [Math.min(lo[0], p.x), Math.min(lo[1], p.y)]; hi = [Math.max(hi[0], p.x), Math.max(hi[1], p.y)]; } }); return [lo.map((n) => +n.toFixed(2)), hi.map((n) => +n.toFixed(2))]; };
    const npc = scene.getObjectByName("npc-" + id); const head = (o) => { let best = null; o.traverse((q) => { if (/head/i.test(q.name) && !best) best = q; }); return best; };
    const nh = head(npc); const hero = scene.getObjectByName("hero") ?? null;
    const p = npc.getWorldPosition(new V());
    const db = document.querySelector(".dialog-box")?.getBoundingClientRect();
    return { talking: l.talking, npcHeadName: nh?.name ?? null, npcHeadBox: nh ? box(nh) : null, npcAt: ndc(p.x, p.y + 1.32, p.z), heroHead: ndc(l.x, l.y + 1.55, l.z), boxTopNdc: db ? +(1 - (2 * db.top) / innerHeight).toFixed(2) : null, cam: [camera.position.x, camera.position.y, camera.position.z].map((n) => +n.toFixed(2)), aspect: +camera.aspect.toFixed(2) };
  }, npcId);
  console.log(sz, JSON.stringify(m));
  await page.screenshot({ path: `screenshots/run137/${tag}-${sz}.png`, timeout: 120000 }).catch((e) => console.log("shot", e.message.slice(0, 60)));
  console.log("errors", JSON.stringify(errors.slice(0, 3)));
  await browser.close();
}
