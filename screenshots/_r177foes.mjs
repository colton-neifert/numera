// Run 177 COMPENDIUM probe: for each batch species — calm close-up, the foe noticing + attacking the hero,
// a real sword fight (V key) until it is defeated, the drop, and draw calls with/without the foes.
// Usage: node screenshots/_r177foes.mjs [batch] [species,...]
import { boot } from "./_r23lib.mjs";
import fs from "fs";
const BATCH = process.argv[2] || "1";
const ONLY = process.argv[3] ? process.argv[3].split(",") : null;
const OUT = `screenshots/run177/enemies/b${BATCH}`;
fs.mkdirSync(OUT, { recursive: true });
const { browser, page, errors, L } = await boot("low", { width: 640, height: 480 });
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, holding: "sword" }); const l = g.live(); l.day = 0.45; l.god = true; l.holding = "sword"; });
await page.waitForTimeout(1500);
await page.waitForFunction(() => Boolean(window.__compendium), null, { timeout: 120000 });
const species = await L(() => [...new Set(window.__compendium.list.map((L) => L.foe.sp))]);
const out = { species: {}, errors: [] };
const gameWait = (secs) => L((secs) => new Promise((done) => { const l = window.__gameTest.live(); const t0 = l.playT; const r0 = performance.now(); const tick = () => (l.playT - t0 > secs || performance.now() - r0 > 120000 ? done(l.playT - t0) : requestAnimationFrame(tick)); requestAnimationFrame(tick); }), secs);
async function doSpecies(sp) {
  const res = { sp };
  const f0 = await L((sp) => { const L = window.__compendium.list.find((L) => L.foe.sp === sp && L.foe.st !== "gone"); return { id: L.foe.id, x: L.foe.homeX, z: L.foe.homeZ }; }, sp);
  res.id = f0.id;
  // 1) calm close-up: hero 30 m off so it doesn't notice, camera in front of it
  await L((f) => { const l = window.__gameTest.live(); l.warpTo = { x: f.x + 30, z: f.z }; l.shotCam = null; }, f0);
  await page.waitForTimeout(2500);
  await gameWait(1.5);
  const cam = async (dist, up, side = 0) => L(([id, dist, up, side]) => {
    const L = window.__compendium.list.find((L) => L.foe.id === id); const f = L.foe; const l = window.__gameTest.live();
    const g = window.__three.scene.getObjectByName(`foe-${id}`); const gy = g ? g.position.y : 0;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    const h = f.sp === "snapvine" ? 1.2 : f.sp === "boulderback" || f.sp === "cragmaw" ? 1.1 : f.sp === "coilcrusher" ? 0.5 : f.sp === "gloomknight" || f.sp === "ironhulk" ? 1.3 : f.sp === "cragpup" ? 0.6 : f.sp.endsWith("wing") || f.sp === "rookbeak" || f.sp === "needlewasp" ? 0 : 0.8;
    l.shotCam = { x: f.x + fx * dist + fz * side, y: gy + h + up, z: f.z + fz * dist - fx * side, lx: f.x, ly: gy + h, lz: f.z };
    return { st: f.st, x: f.x, z: f.z, y: f.y, gy };
  }, [f0.id, dist, up, side]);
  res.calm = await cam(3.6, 0.9, 1.6);
  await gameWait(0.3);
  await cam(3.6, 0.9, 1.6);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${sp}-calm.png` });
  // draw calls with and without this species' group visible
  res.calls = await L((id) => { const s = window.__three; const r = s.gl; const g = s.scene.getObjectByName("compendium-foes"); r.info.autoReset = false; r.info.reset(); r.render(s.scene, s.camera); const on = r.info.render.calls; g.visible = false; r.info.reset(); r.render(s.scene, s.camera); const off = r.info.render.calls; g.visible = true; r.info.autoReset = true; return { on, off, foes: on - off }; }, f0.id);
  // 2) notice + attack: hero 3.5 m in front (charger: 9 m), stand still, shield down
  const near = ["tuskrump", "shellbug", "brambleback", "ironback", "snapshell", "cragpup"].includes(sp) ? 9 : ["reedarcher", "bonesarcher"].includes(sp) ? 8 : ["snapvine", "coilcrusher"].includes(sp) ? 3 : 4;
  await L(([f, near]) => { const l = window.__gameTest.live(); l.shotCam = null; l.warpTo = { x: f.x + near, z: f.z }; }, [f0, near]);
  await page.waitForTimeout(2000);
  const seen = await L((id) => new Promise((done) => { const L = window.__compendium.list.find((L) => L.foe.id === id); const l = window.__gameTest.live(); const t0 = l.playT; const r0 = performance.now(); const s = new Set(); let shot = false; const hurt0 = window.__compendium.stats.hurt; const blk0 = window.__compendium.stats.blocked;
    const tick = () => { s.add(L.foe.st); if (!shot && (L.foe.st === "attack" || L.foe.st === "windup")) { shot = true; } if (l.playT - t0 > 6 || performance.now() - r0 > 120000) done({ states: [...s], hurt: window.__compendium.stats.hurt - hurt0, blocked: window.__compendium.stats.blocked - blk0 }); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), f0.id);
  res.engage = seen;
  // action shot: side view of it attacking
  const act = await L((id) => new Promise((done) => { const L = window.__compendium.list.find((L) => L.foe.id === id); const l = window.__gameTest.live(); const r0 = performance.now(); const tick = () => { if (L.foe.st === "attack" || L.foe.st === "windup" || performance.now() - r0 > 60000) done(L.foe.st); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), f0.id);
  await cam(1.2, 2.4, 6.5);
  await page.screenshot({ path: `${OUT}/${sp}-attack.png` });
  res.actionState = act;
  // Z-targeting: the foe in front should take the lock
  await L((id) => { const l = window.__gameTest.live(); const f = window.__compendium.list.find((L) => L.foe.id === id).foe; l.yaw = Math.atan2(-(f.x - l.x), -(f.z - l.z)); l.lock = null; }, f0.id);
  await page.keyboard.down("KeyZ"); await page.waitForTimeout(120); await page.keyboard.up("KeyZ");
  await gameWait(0.3);
  res.lock = await L(() => { const l = window.__gameTest.live(); const id = l.lock ? l.lock.id : null; l.lock = null; return id; });
  // 3) fight: face it and swing (V) until it is gone
  await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.lock = null; });
  const fight = { hp: [], swings: 0, glances0: await L(() => window.__compendium.stats.glance) };
  const drops0 = await L(() => window.__gameTest.live().drops.length);
  const tStart = await L(() => window.__gameTest.live().playT);
  for (let k = 0; k < 160; k++) {
    const st = await L((id) => {
      const L = window.__compendium.list.find((L) => L.foe.id === id); const f = L.foe; const l = window.__gameTest.live();
      // step in beside/behind it (OoT: circle to its side), face it
      const bx = f.x - Math.sin(f.yaw + 0.9) * 1.3, bz = f.z - Math.cos(f.yaw + 0.9) * 1.3;
      const chg = ["tuskrump", "shellbug", "brambleback", "ropesnap", "ironback", "snapshell", "cragpup"].includes(f.sp);
      const arch = ["reedarcher", "bonesarcher"].includes(f.sp);
      const close = arch ? { x: f.x - Math.sin(f.yaw) * 1.15, z: f.z - Math.cos(f.yaw) * 1.15 } : { x: bx, z: bz };
      if (Math.hypot(l.x - close.x, l.z - close.z) > 0.6 && f.st !== "gone" && (arch || !chg || f.st === "recover" || f.st === "stun" || f.st === "hit")) { l.x = close.x; l.z = close.z; }
      l.holding = "sword"; l.yaw = Math.atan2(-(f.x - l.x), -(f.z - l.z));
      return { st: f.st, hp: f.hp, t: l.playT, swinging: l.swinging };
    }, f0.id);
    if (fight.hp[fight.hp.length - 1] !== st.hp) fight.hp.push(st.hp);
    if (st.st === "gone" || st.t - tStart > 40) { fight.gone = st.st === "gone"; break; }
    // chargers (boar, beetle): OoT style, only cut while it is dizzy / recovering after a charge
    if (["tuskrump", "shellbug", "brambleback", "ropesnap", "ironback", "snapshell", "cragpup"].includes(sp) && st.st !== "recover" && st.st !== "stun" && st.st !== "hit") {
      await page.keyboard.down("KeyC"); await gameWait(0.25); await page.keyboard.up("KeyC");
      continue;
    }
    await page.keyboard.down("KeyV"); await page.waitForTimeout(80); await page.keyboard.up("KeyV");
    fight.swings++;
    await gameWait(0.7);
  }
  fight.secs = +((await L(() => window.__gameTest.live().playT)) - tStart).toFixed(1);
  fight.glances = (await L(() => window.__compendium.stats.glance)) - fight.glances0;
  fight.drops = (await L(() => window.__gameTest.live().drops.length)) - drops0;
  fight.lastDrop = await L(() => { const d = window.__gameTest.live().drops; return d[d.length - 1] ?? null; });
  res.fight = fight;
  await page.screenshot({ path: `${OUT}/${sp}-defeat.png` });
  out.species[sp] = res;
  console.log(sp, JSON.stringify(res));
}
for (const sp of species) {
  if (ONLY && !ONLY.includes(sp)) continue;
  for (let tries = 0; tries < 3; tries++) {
    try { await doSpecies(sp); break; } catch (e) {
      console.log("retry", sp, String(e).slice(0, 120));
      await page.waitForFunction(() => Boolean(window.__gameTest && window.__compendium), null, { timeout: 240000 });
      await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, holding: "sword" }); const l = g.live(); l.god = true; });
      await page.waitForTimeout(3000);
    }
  }
}
out.errors = errors.slice(0, 20);
const all = Object.values(out.species);
out.pass = all.length > 0 && all.every((r) => r.fight.gone && r.engage.states.includes("attack"));
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(out, null, 2));
console.log(out.pass ? "RESULT PASS" : "RESULT FAIL", JSON.stringify(out.errors));
await browser.close();
