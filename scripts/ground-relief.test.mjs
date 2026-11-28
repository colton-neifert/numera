// Run 331 GROUND_RELIEF / GROUND_VARIETY / KEEP_BROOK: the land is not flat, but paths, pads, water and the brook bridge still are.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const probe = `
const F = await import("./src/game/world3d/field.ts");
const G = await import("./src/game/world3d/groundPatch.ts");
const K = await import("./src/game/world3d/keepBrook.ts");
const out = {};
let n = 0, bumpy = 0, sMax = 0, rMin = 1e9, rMax = -1e9;
for (let x = -520; x <= 520; x += 5) for (let z = -520; z <= 380; z += 5) {
  const r = F.groundRelief(x, z);
  n++; if (Math.abs(r) > 0.05) bumpy++;
  rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
  const s = Math.hypot((F.groundRelief(x + 1.5, z) - F.groundRelief(x - 1.5, z)) / 3, (F.groundRelief(x, z + 1.5) - F.groundRelief(x, z - 1.5)) / 3);
  sMax = Math.max(sMax, s);
}
out.bumpy = bumpy / n; out.sMax = sMax; out.rMin = rMin; out.rMax = rMax;
let padMax = 0;
for (const p of F.housePads()) for (const [ox, oz] of [[0, 0], [p.hx - 0.5, 0], [0, p.hz - 0.5]]) padMax = Math.max(padMax, Math.abs(F.groundRelief(p.x + ox, p.z + oz)));
out.padMax = padMax;
let pathMax = 0;
for (const r of F.PATH_RUNS) for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; for (let t = 0; t <= 1; t += 0.1) pathMax = Math.max(pathMax, Math.abs(F.groundRelief(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))); }
out.pathMax = pathMax;
let gs = 0, gn = 0, rock = 0, dirt = 0; const P = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };
for (let x = -400; x < 400; x += 6) for (let z = -300; z < 300; z += 6) { G.groundPatch(x, z, 0.05, P); gs += P.grass; gn++; if (P.rock > 0.4) rock++; if (P.dirt > 0.4) dirt++; }
out.grass = gs / gn; out.rock = rock / gn; out.dirt = dirt / gn;
// Brook: bed lower than banks, deck above both, spawn untouched.
const zc = K.keepBrookZ(0.2);
out.bedBelowBank = F.fieldHeight(0.2, zc + 3.6) - F.fieldHeight(0.2, zc);
out.deckAboveBed = F.keepBridgeDeck(zc) - F.fieldHeight(0.2, zc);
out.deckOnBridge = K.onKeepBridge(0.2, zc) && F.heightAt(0.2, zc) >= F.keepBridgeDeck(zc) - 1e-6;
let maxStep = 0; let prev = F.heightAt(0.2, zc - 6);
for (let z = zc - 6; z <= zc + 6; z += 0.25) { const h = F.heightAt(0.2, z); maxStep = Math.max(maxStep, Math.abs(h - prev)); prev = h; }
out.maxStep = maxStep;
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
const r = JSON.parse(raw.trim().split("\n").pop());

test("the land is bumpy, not flat, with the bumps kept gentle", () => {
  assert.ok(r.bumpy > 0.5, `bumpy share ${r.bumpy}`);
  assert.ok(r.rMax - r.rMin > 1.5, "relief range");
  assert.ok(r.sMax < 0.5, `relief slope ${r.sMax} stays walkable for the horse and bike`);
});
test("house pads stay level and paths stay walkable", () => {
  assert.ok(r.padMax < 0.03, `pad relief ${r.padMax}`);
  assert.ok(r.pathMax < 0.2, `path relief ${r.pathMax}`);
});
test("meadows keep most of their grass but have bare earth and stony patches", () => {
  assert.ok(r.grass > 0.5 && r.grass < 0.92, `grass share ${r.grass}`);
  assert.ok(r.rock > 0.03 && r.dirt > 0.05, `rock ${r.rock} dirt ${r.dirt}`);
});
test("the keep-road brook is cut into the ground and the bridge deck rides above it", () => {
  assert.ok(r.bedBelowBank > 0.3, `bed ${r.bedBelowBank} below the bank`);
  assert.ok(r.deckAboveBed > 0.5, `deck ${r.deckAboveBed} above the bed`);
  assert.ok(r.deckOnBridge, "heightAt on the bridge is the deck");
  assert.ok(r.maxStep < 0.45, `largest step along the road ${r.maxStep}`);
});
