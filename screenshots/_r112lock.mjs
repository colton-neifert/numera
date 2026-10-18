// Run 112: dungeon softlock audit. For every temple, with the game's own colliders (clampDungeon walls/props,
// collideDoors), flood-fill the floor from the entrance on a 0.5 m grid, then play the progression as a fixed
// point: whatever is reachable gets done (switch hit, key taken, plates pressed if both stones and plates are
// reachable, pads/eyes/torches done, ranged eye only once a bow/sling/boomerang chest has been reached).
// Report per temple what stays unreachable (keys, switches, chests, plates, blocks, prize) and the order.
import { boot } from "./_r26lib.mjs";
import { appModule } from "./_r94lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const U = {};
for (const f of ["puzzles.ts", "dungeon.tsx", "dungeonLayout.ts", "field.ts"]) U[f] = await appModule(L, "/src/game/world3d/" + f);
const r = await L(async (U) => {
  const P = await import(U["puzzles.ts"]), D = await import(U["dungeon.tsx"]), DL = await import(U["dungeonLayout.ts"]), F = await import(U["field.ts"]);
  const out = {};
  for (const world of Object.keys(P.PUZZLES)) {
    if (!F.isDungeon(world)) continue;
    const spec = P.PUZZLES[world];
    const rt = P.makeRuntime(world);
    rt.opened = new Set();
    const b = D.dungeonBounds(world);
    const step = 0.5;
    const nx = Math.ceil((2 * b.x) / step) + 1, nz = Math.ceil((b.zMax - b.zMin) / step) + 1;
    const free = (x, z) => { const c = D.clampDungeon(x, z, world); if (Math.hypot(c.x - x, c.z - z) > 0.05) return false; return !P.collideDoors(rt, spec, x, z); };
    const flood = (sx, sz) => {
      const seen = new Uint8Array(nx * nz); const q = [];
      const id = (i, j) => j * nx + i;
      let si = Math.round((sx + b.x) / step), sj = Math.round((sz - b.zMin) / step);
      // nearest free cell to the start
      let found = false;
      for (let rr = 0; rr < 20 && !found; rr++) for (let di = -rr; di <= rr && !found; di++) for (let dj = -rr; dj <= rr && !found; dj++) { const i = si + di, j = sj + dj; if (i >= 0 && j >= 0 && i < nx && j < nz && free(-b.x + i * step, b.zMin + j * step)) { si = i; sj = j; found = true; } }
      if (!found) return null;
      seen[id(si, sj)] = 1; q.push(si, sj);
      while (q.length) { const j = q.pop(), i = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= nx || c >= nz || seen[id(a, c)]) continue; if (!free(-b.x + a * step, b.zMin + c * step)) { seen[id(a, c)] = 2; continue; } seen[id(a, c)] = 1; q.push(a, c); } }
      return { near: (x, z, r) => { const i0 = Math.floor((x - r + b.x) / step), i1 = Math.ceil((x + r + b.x) / step), j0 = Math.floor((z - r - b.zMin) / step), j1 = Math.ceil((z + r - b.zMin) / step); for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(nz - 1, j1); j++) if (seen[id(i, j)] === 1 && Math.hypot(-b.x + i * step - x, b.zMin + j * step - z) <= r) return true; return false; }, count: seen.reduce((a, v) => a + (v === 1), 0) };
    };
    const start = { x: 0, z: b.zMax - 3 };
    const order = []; let ranged = false; const got = new Set();
    for (let it = 0; it < 30; it++) {
      const R = flood(start.x, start.z); if (!R) { order.push("NO START"); break; }
      let changed = false;
      const mark = (k) => { if (!got.has(k)) { got.add(k); order.push(k); changed = true; } };
      const SW = 1.7; // swing reach + switch radius
      const sws = spec.switches.filter((s) => !s.ranged);
      if (sws[0] && !rt.switchOn && R.near(sws[0].x, sws[0].z, SW)) { rt.switchOn = true; mark("switch"); }
      for (const s of spec.switches.filter((s) => s.ranged)) if (!rt.farOn && ranged && R.near(s.x, s.z, 14)) { rt.farOn = true; rt.shortcut = true; mark("far-eye"); }
      if (spec.plates.length && !rt.platesOn && spec.plates.every((p) => R.near(p.x, p.z, 1.2)) && rt.blocks.every((k) => R.near(k.x, k.z, 1.6))) { rt.platesOn = true; mark("plates"); }
      if (spec.pads && !rt.padOn && spec.pads.every((p) => R.near(p.x, p.z, 0.9))) { rt.padOn = true; if (world !== "cavern") rt.switch2On = true; mark("pads"); }
      if (spec.eyes && spec.eyeOrder && !rt.eyeOn && spec.eyes.every((e) => R.near(e.x, e.z, ranged ? 14 : 1.9))) { rt.eyeOn = true; if (world !== "cavern") rt.switch2On = true; mark("eyes"); }
      if (spec.torches && spec.torchOrder && !rt.switch2On && spec.torches.every((t) => R.near(t.x, t.z, 1.6))) { rt.switch2On = true; mark("torches"); }
      for (const k of spec.keys) if (P.keyVisible(rt, k) && R.near(k.x, k.z, 1.2)) { rt.opened.add(k.id); if (k.kind === "boss") rt.hasBoss = true; else if (k.kind === "key2") rt.hasKey2 = true; else rt.hasKey = true; mark("key:" + k.id + (k.kind ? "/" + k.kind : "")); }
      for (const c of spec.chests) if (!got.has("chest:" + c.id + (c.item ? "/" + c.item : "")) && (c.need !== "key" || rt.hasKey) && (c.need !== "plates" || rt.platesOn) && R.near(c.x, c.z, 1.6)) { mark("chest:" + c.id + (c.item ? "/" + c.item : "")); if (["bow", "sling", "boom"].includes(c.item)) ranged = true; }
      // Sun Hollow's "mix" room (cavernDungeon.tsx CavernCombine): crate on plate + eye struck + standing on the pad.
      // The crate is clamped to |x|<16, |z-room|<14 inside a 22 m half-width room, so the hero can always get behind it.
      if (world === "cavern" && !rt.switch2On) { const z8 = DL.roomZ(8); if (R.near(8.4, z8, 1.2) && R.near(0, z8 - 5, 1.9) && R.near(0, z8 + 8, 0.9) && R.near(-8.4, z8 + 4, 1.6)) { rt.switch2On = true; mark("mix"); } }
      if (!changed) break;
    }
    const R = flood(start.x, start.z);
    const prize = world === "cavern" ? { x: 0, z: DL.lastRoomZ(world) - 4.5 } : D.dungeonPrizeAt(world);
    const miss = [];
    if (!R.near(prize.x, prize.z, 2.5)) miss.push(`prize(${prize.x},${prize.z.toFixed(1)})`);
    for (const k of spec.keys) if (!rt.opened.has(k.id)) miss.push(`key:${k.id}${k.kind ? "/" + k.kind : ""}(need ${k.need})@${k.x},${k.z.toFixed(1)}`);
    for (const c of spec.chests) if (!got.has("chest:" + c.id + (c.item ? "/" + c.item : ""))) miss.push(`chest:${c.id}${c.item ? "/" + c.item : ""}(need ${c.need})@${c.x},${c.z.toFixed(1)}`);
    for (const d of spec.doors) if (!P.doorOpen(rt, d)) miss.push(`door:${d.id}(need ${d.need})@${d.z.toFixed(1)}`);
    for (const k of rt.blocks) if (!R.near(k.x, k.z, 1.6)) miss.push(`block:${k.id}@${k.x},${k.z.toFixed(1)}`);
    if (world === "cavern") { const z8 = DL.roomZ(8); miss.push("mixdbg z8=" + z8 + " " + [[8.4, z8, 1.2], [0, z8 - 5, 1.9], [0, z8 + 8, 0.9], [-8.4, z8 + 4, 1.6]].map(([x, z, r]) => R.near(x, z, r) ? 1 : 0).join("")); }
    out[world] = { cells: R.count, order, miss, ranged };
  }
  return out;
}, U);
for (const [w, v] of Object.entries(r)) console.log(w, "cells", v.cells, "| order:", v.order.join(" > "), "| UNREACHED:", v.miss.length ? v.miss.join(", ") : "none");
fs.writeFileSync("screenshots/run112/lock-audit.json", JSON.stringify(r, null, 1));
await browser.close();
