// node screenshots/run147/chk/_talkcam.mjs TAG — talk camera framing at iPad 1024x768, iPad Pro 1366x1024 (touch) and desktop 1440x900.
import { boot } from "../../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const sizes = (process.env.SIZES || "1024x768t,1366x1024t,1440x900").split(",");
const npcId = process.env.NPC || "fern";
for (const sz of sizes) {
  const [w, h] = sz.replace("t", "").split("x").map(Number);
  const { browser, page, errors, L } = await boot("low", { width: w, height: h }, sz.endsWith("t"));
  await L((o) => { window.__offX = o[0]; window.__offZ = o[1]; }, [process.env.OFFX || 1.2, process.env.OFFZ || 0.5]);
  await L((v) => { window.__dist = v; }, process.env.DIST || "1.2");
  if (process.env.START) await L((v) => { const [x, z] = v.split(",").map(Number); window.__start = { x, z }; }, process.env.START);
  if (process.env.TC) await L((tc) => { window.__talkCam = JSON.parse(tc); }, process.env.TC);
  await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = window.__start ?? { x: 0, z: -100 }; });
  await page.waitForTimeout(9000);
  console.log("at", JSON.stringify(await L((id) => { const l = window.__gameTest.live(); const p = l.npcPos[id]; if (p) l.warpTo = { x: p.x + (+window.__offX || 1.2), z: p.z + (+window.__offZ || 0.5) }; return p; }, npcId)));
  await page.waitForTimeout(6000);
  await L((id) => { const sc = window.__three.scene; const o = sc.getObjectByName("npc-" + id); if (!o) return; const V = sc.position.constructor; const p = o.getWorldPosition(new V()); window.__gameTest.live().warpTo = { x: p.x + (+window.__offX || 1.2), z: p.z + (+window.__offZ || 0.5) }; }, npcId);
  await page.waitForTimeout(4000);
  if (process.env.HOUSE) {
    await L((h) => { window.__gameTest.live().doorUse = { id: h, dir: "in", t: 0 }; }, process.env.HOUSE);
    await page.waitForFunction((h) => window.__gameTest.live().house === h, process.env.HOUSE, { timeout: 120000 }).catch(() => console.log("no house"));
    await page.waitForTimeout(5000);
    // Indoors: npcPos is the interior spot (a second npc-<id> object can stand outside); stand 1.2 m in front of it, toward the room centre.
    console.log("in", JSON.stringify(await L((id) => { const l = window.__gameTest.live(); const p = l.npcPos[id]; const cx = l.x, cz = l.z; const d = Math.hypot(cx - p.x, cz - p.z) || 1; const D = +(window.__dist || 1.2); l.x = p.x + ((cx - p.x) / d) * D; l.z = p.z + ((cz - p.z) / d) * D; return [p, [l.x, l.z]]; }, npcId)));
    if (process.env.HXZ) console.log("local", JSON.stringify(await L((o) => { const [hx, hz] = o.xz.split(",").map(Number); const l = window.__gameTest.live(); const [cx0, cz0] = o.hc.split(",").map(Number); const c = { x: cx0, z: cz0 }; l.x = c.x + hx; l.z = c.z + hz; const p = l.npcPos[o.id]; if (p) l.yaw = Math.atan2(-(p.x - l.x), -(p.z - l.z)); return { c, hero: [l.x, l.z], npc: p }; }, { xz: process.env.HXZ, hc: process.env.HC, id: npcId })));
    await page.waitForTimeout(3000);
  }
  await L((id) => { window.__gameTest.live().pendingTalk = id; }, npcId);
  await page.waitForTimeout(+(process.env.WAIT || 9000));
  const m = await L((id) => {
    const { scene, camera } = window.__three; const V = scene.position.constructor; const l = window.__gameTest.live();
    const ndc = (x, y, z) => { const v = new V(x, y, z).project(camera); return [+v.x.toFixed(2), +v.y.toFixed(2)]; };
    const box = (o) => { let lo = [9, 9], hi = [-9, -9]; o.updateWorldMatrix(true, true); o.traverse((q) => { if (!q.isMesh || !q.visible) return; q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox; for (const cx of [b.min.x, b.max.x]) for (const cy of [b.min.y, b.max.y]) for (const cz of [b.min.z, b.max.z]) { const v = new V(cx, cy, cz).applyMatrix4(q.matrixWorld); const p = v.project(camera); if (p.z > 1) continue; lo = [Math.min(lo[0], p.x), Math.min(lo[1], p.y)]; hi = [Math.max(hi[0], p.x), Math.max(hi[1], p.y)]; } }); return [lo.map((n) => +n.toFixed(2)), hi.map((n) => +n.toFixed(2))]; };
    let npc = null; { let bd = 1e9; const V0 = scene.position.constructor; scene.traverse((q) => { if (q.name !== "npc-" + id) return; const pp = q.getWorldPosition(new V0()); const dd = Math.hypot(pp.x - l.x, pp.z - l.z); if (dd < bd) { bd = dd; npc = q; } }); } const head = (o) => { let best = null; o.traverse((q) => { if (/head/i.test(q.name) && !best) best = q; }); return best; };
    const nh = npc ? head(npc) : null; const names = []; if (!npc) scene.traverse((q) => { if (/tallow/i.test(q.name)) names.push(q.name); }); const hero = scene.getObjectByName("hero") ?? null;
    const p = npc ? npc.getWorldPosition(new V()) : new V(l.npcPos[id].x, l.y, l.npcPos[id].z); if (npc) p.y = Math.max(p.y, l.y); const kid = Boolean(l.npcPos[id]?.kid);
    const db = document.querySelector(".dialog-box")?.getBoundingClientRect();
    const hut = window.__houseDbg ?? null; return { hut, hero: [+l.x.toFixed(1), +l.z.toFixed(1)], npcP: [+p.x.toFixed(1), +p.z.toFixed(1)], names: names.slice(0, 5), house: l.house, kid, npcY: +p.y.toFixed(2), heroY: +l.y.toFixed(2), talking: l.talking, npcHeadName: nh?.name ?? null, npcHeadBox: nh ? box(nh) : null, npcAt: ndc(p.x, p.y + (kid ? 0.95 : 1.32), p.z), heroHead: ndc(l.x, l.y + 1.55, l.z), boxTopNdc: db ? +(1 - (2 * db.top) / innerHeight).toFixed(2) : null, cam: [camera.position.x, camera.position.y, camera.position.z].map((n) => +n.toFixed(2)), aspect: +camera.aspect.toFixed(2) };
  }, npcId);
  console.log(sz, JSON.stringify(m));
  if (process.env.DBG) console.log("ray", JSON.stringify(await L((id) => { const { scene, camera } = window.__three; const V = scene.position.constructor; const l = window.__gameTest.live(); const p = l.npcPos[id]; const R = new (window.__gameTest.Raycaster ?? Object)(); let out = []; let npc = null, bd = 1e9; scene.traverse((q) => { if (q.name !== "npc-" + id) return; const pp = q.getWorldPosition(new V()); const dd = Math.hypot(pp.x - p.x, pp.z - p.z); if (dd < bd) { bd = dd; npc = q; } }); let meshes = 0, vis = 0; const anc = []; if (npc) { npc.traverse((q) => { if (q.isMesh) { meshes++; let v = true; for (let a = q; a; a = a.parent) if (!a.visible) v = false; if (v) vis++; } }); for (let a = npc; a; a = a.parent) anc.push((a.name || a.type) + (a.visible ? "" : "(hidden)")); } const objs = []; scene.traverse((q) => { if (!q.isMesh) return; q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox.clone().applyMatrix4(q.matrixWorld); const c = new V(); b.getCenter(c); const sz = new V(); b.getSize(sz); if (sz.y > 1.2 && c.distanceTo(new V(p.x, 1, p.z)) < 3) objs.push([q.name || q.parent?.name || "?", q.material?.color?.getHexString?.(), c.toArray().map((n) => +n.toFixed(1)), sz.toArray().map((n) => +n.toFixed(1))]); }); return { bd, meshes, vis, anc: anc.slice(0, 8), big: objs.slice(0, 12) }; }, npcId)));
  await page.screenshot({ path: `screenshots/run147/chk/${tag}-${npcId}-${sz}.png`, timeout: 120000 }).catch((e) => console.log("shot", e.message.slice(0, 60)));
  console.log("errors", JSON.stringify(errors.slice(0, 3)));
  await browser.close();
}
