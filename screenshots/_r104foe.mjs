// Run 104 (from _r97foe): real-input knockback + leash + bark probe. ENV TAG, FOES="id:label,..." , LEASH=id
import { boot } from "./_r26lib.mjs";
import { appModule, hookSfx, sfxLog, press, place, faceYaw, burst } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const FOES = (process.env.FOES || "meadow-e16:grayfang,meadow-e0:grovelizard,meadow-e12:boglizard").split(",").filter((s) => s !== "none").map((s) => s.split(":"));
const LEASH = process.env.LEASH ?? "meadow-e8";
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 700 });
await hookSfx(L);
if (process.env.BARKTRACE) await L(async (url) => { const m = await import(url); const f = m.sfx.bark; window.__barks = []; m.sfx.bark = (...a) => { const l = window.__gameTest.live(); window.__barks.push({ t: +l.playT.toFixed(3), hs: +l.hitStop.toFixed(3), s: new Error().stack.split("\n")[2].trim().slice(-60) }); return f(...a); }; }, await appModule(L, "/src/game/audio.ts"));
await L(async (u) => { window.__grid = await import(u); }, await appModule(L, "/src/game/world3d/lush/grid.ts"));
await L(() => {
  const l = window.__gameTest.live(); l.god = true;
  // Finds the foe's root group by its position (the FoeBody root sits exactly at foeTrack x,z).
  window.__foeRoot = (id) => { const t = l.foeTrack[id]; if (!t) return null; let best = null; window.__three.scene.traverse((o) => { if (o.type !== "Group" || best) return; if (Math.abs(o.position.x - t.x) < 1e-4 && Math.abs(o.position.z - t.z) < 1e-4 && o.children.length) best = o; }); return best; };
  window.__foeSnap = (id) => { const t = l.foeTrack[id]; const r = window.__foeRoot(id); return { x: t ? +t.x.toFixed(2) : null, z: t ? +t.z.toFixed(2) : null, hp: l.foeHp[id] ?? null, yaw: r ? +r.rotation.y.toFixed(3) : null, rx: r ? +r.rotation.x.toFixed(2) : null, gy: r && t ? +(r.position.y - window.__grid.sampleH(t.x, t.z)).toFixed(2) : null, flashN: l.foeFlashN, t: +l.playT.toFixed(2), dead: (window.__gameTest.store().defeated.meadow || []).includes(id) }; };
});
const snap = (id) => L((id) => window.__foeSnap(id), id);
const out = {};
const saveJ = (urls, name) => urls.forEach((u, i) => fs.writeFileSync(`screenshots/run104/${TAG}-${name}${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
const camFor = async (fx, fz, hx, hz) => {
  const gy = await L(([x, z]) => window.__grid.sampleH(x, z), [fx, fz]);
  const dx = fx - hx, dz = fz - hz, d = Math.hypot(dx, dz) || 1, rx = -dz / d, rz = dx / d;
  const mx = (fx + hx) / 2, mz = (fz + hz) / 2;
  return [[mx + rx * 4.2, gy + 2.2, mz + rz * 4.2], [mx, gy + 0.6, mz]];
};
for (const [id, label] of FOES) {
  const r = { id, label, swings: [] };
  const home = await L((id) => window.__gameTest.live().foeTrack[id] ?? null, id);
  // Walk in from 20 m so it loads, then close in.
  let s = await snap(id);
  if (s.x == null) {
    // Not spawned yet: go near its spawn.
    const sp = await L(async ([u, id]) => { const m = await import(u); return m.fieldActors("meadow").enemies.find((e) => e.id === id); }, [await appModule(L, "/src/game/world3d/field.ts"), id]);
    await place(L, sp.x, sp.z + 14, 0); await page.waitForTimeout(8000); s = await snap(id);
  } else { await place(L, s.x, s.z + 14, 0); await page.waitForTimeout(8000); s = await snap(id); }
  r.home = s;
  console.log(label, "start", JSON.stringify(s));
  await sfxLog(L, true);
  for (let k = 0; k < +(process.env.SWINGS || 14); k++) {
    s = await snap(id);
    if (s.dead || s.x == null) break;
    const hx = s.x, hz = s.z + 1.25;
    await place(L, hx, hz, faceYaw(hx, hz, s.x, s.z));
    const [C, T] = await camFor(s.x, s.z, hx, hz);
    const pre = await snap(id);
    await press(page, "KeyV", 110);
    const frames = await burst(L, C, T, 8, 50);
    const track = [];
    for (let j = 0; j < 6; j++) { await page.waitForTimeout(150); track.push(await snap(id)); }
    const post = track[track.length - 1];
    r.swings.push({ pre, track, sfx: (await sfxLog(L, true)).map((e) => e.k + (e.a ? `(${e.a})` : "")) });
    if (pre.hp !== post.hp && !r.hitSaved && post.hp != null) { r.hitSaved = k; saveJ(frames, `${label}-hit-f`); }
    if (track.some((t) => t.dead)) saveJ(frames, `${label}-kill-f`);
    console.log(label, k, "hp", pre.hp, "->", post.hp, "kbPeak", Math.max(...track.map((t) => t.x == null ? 0 : Math.hypot(t.x - pre.x, t.z - pre.z))).toFixed(2), "flash", pre.flashN, "->", post.flashN, "gy", track.map((t) => t.gy).join("/"), r.swings.at(-1).sfx.join(" "));
    if (track.some((t) => t.dead)) {
      await page.waitForTimeout(1500);
      r.deathSfx = (await sfxLog(L, true)).map((e) => e.k);
      r.drops = await L(() => window.__gameTest.live().drops.map((d) => d.kind + (d.n || 1) + "@" + d.x.toFixed(1) + "," + d.z.toFixed(1)));
      saveJ(await burst(L, C, T, 1, 10), `${label}-die-z`);
      r.rootAfter = await L((id) => Boolean(window.__foeRoot(id)), id);
      console.log(label, "DEAD", JSON.stringify({ deathSfx: r.deathSfx, drops: r.drops }));
      break;
    }
  }
  out[label] = r;
}
if (LEASH) {
  // Leash: let a fang notice you, then walk straight away 45 m; where does it stop?
  let s = await snap(LEASH);
  const sp = await L(async ([u, id]) => { const m = await import(u); return m.fieldActors("meadow").enemies.find((e) => e.id === id); }, [await appModule(L, "/src/game/world3d/field.ts"), LEASH]);
  await place(L, sp.x, sp.z + 16, 0); await page.waitForTimeout(8000);
  await place(L, sp.x, sp.z + 6, 0); await page.waitForTimeout(2500);
  const lt = [];
  for (let k = 0; k <= 60; k++) {
    await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; }, [sp.x, sp.z + 6 + k * 0.75]);
    await page.waitForTimeout(140);
    s = await snap(LEASH);
    lt.push({ heroFromHome: +(6 + k * 0.75).toFixed(1), foeFromHome: s.x == null ? null : +Math.hypot(s.x - sp.x, s.z - sp.z).toFixed(1), heroGap: s.x == null ? null : +Math.hypot(s.x - sp.x, s.z - (sp.z + 6 + k * 0.75)).toFixed(1) });
  }
  await page.waitForTimeout(6000);
  s = await snap(LEASH);
  out.leash = { id: LEASH, home: sp, track: lt, settle: s.x == null ? null : +Math.hypot(s.x - sp.x, s.z - sp.z).toFixed(1) };
  console.log("leash", JSON.stringify(lt.filter((_, i) => i % 6 === 0)), "settle", out.leash.settle, "maxFromHome", Math.max(...lt.map((t) => t.foeFromHome ?? 0)));
}
// Fang close-up: a Gray Fang's head, from the front-side.
if (process.env.FANG) {
  const id = process.env.FANG;
  const sp = await L(async ([u, id]) => { const m = await import(u); return m.fieldActors("meadow").enemies.find((e) => e.id === id); }, [await appModule(L, "/src/game/world3d/field.ts"), id]);
  await place(L, sp.x + 30, sp.z + 30, 0); await page.waitForTimeout(6000);
  await place(L, sp.x + 12, sp.z + 12, 0); await page.waitForTimeout(4000);
  const info = await L((id) => {
    const r = window.__foeRoot(id); if (!r) return null; const T = window.__three; const out = { fangs: [], snout: null };
    r.updateMatrixWorld(true);
    r.traverse((o) => { if (o.name === "wolfFang") { const p = o.getWorldPosition(new o.position.constructor()); out.fangs.push([+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]); out.fangParent = o.parent?.type; } });
    const p = r.position; const yaw = r.rotation.y;
    return { ...out, root: [p.x, p.y, p.z], yaw };
  }, id);
  console.log("fang", JSON.stringify(info));
  if (info && info.fangs.length) {
    const f = info.fangs[0]; const fx = -Math.sin(info.yaw), fz = -Math.cos(info.yaw);
    // N64 foes face +z locally; try both sides and a front-3/4 view.
    const views = [[f[0] + Math.sin(info.yaw) * 0.9 + Math.cos(info.yaw) * 0.5, f[1] + 0.15, f[2] + Math.cos(info.yaw) * 0.9 - Math.sin(info.yaw) * 0.5], [f[0] - fx * 0.9, f[1] + 0.1, f[2] - fz * 0.9], [f[0] + Math.cos(info.yaw) * 0.9, f[1] + 0.1, f[2] - Math.sin(info.yaw) * 0.9]];
    await L(() => { window.__gameTest.live().paused = true; });
    for (let i = 0; i < views.length; i++) saveJ(await burst(L, views[i], f, 1, 10), `fang-v${i}-`);
    await L(() => { window.__gameTest.live().paused = false; });
  }
  out.fang = info;
}
if (process.env.BARKTRACE) { const b = await L(() => window.__barks); const gaps = b.slice(1).map((e, i) => +(e.t - b[i].t).toFixed(2)); console.log("barks", b.length, "gameT", b.length ? +(b.at(-1).t - b[0].t).toFixed(1) : 0, "minGap", Math.min(...gaps), "gaps", JSON.stringify(gaps.slice(0, 40))); out.barks = b; }
fs.writeFileSync(`screenshots/run104/${TAG}.json`, JSON.stringify(out, null, 1));
console.log("errors", errors.slice(0, 5));
await browser.close();
