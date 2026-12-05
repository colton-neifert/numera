// Run 407 FAR_RING_REACH: the Far Tower's gold ring (21.6 m up) must be hookable from the ground with the real aim limits.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "ring407-"));
const tx = (p) => ts.transpileModule(readFileSync(p, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "g.mjs"), tx("src/game/grappleAim.ts"));
const G = await import(pathToFileURL(join(dir, "g.mjs")).href);
const AIM_PITCH_MAX = 0.9;

// the real numbers: ring 25.3 up (grass 2.45), 10.3 m out from the tower on the door side
const ring = { x: -178.5, y: 25.3, z: -8.0, r: 1.5 };
const eyeAt = (d, ang = 0) => ({ x: ring.x + Math.cos(0.4 + ang) * d, y: 2.45 + 1.25, z: ring.z + Math.sin(0.4 + ang) * d });

function reachable(eye, yaw0, pitch0) {
  const a = G.fieldRingAimAssist([ring], eye, yaw0, pitch0);
  if (a.ring < 0) return false;
  const dir = { x: -Math.sin(a.yaw) * Math.cos(a.pitch), y: Math.sin(a.pitch), z: -Math.cos(a.yaw) * Math.cos(a.pitch) };
  const t = (ring.x - eye.x) * dir.x + (ring.y - eye.y) * dir.y + (ring.z - eye.z) * dir.z;
  const px = eye.x + dir.x * t, py = eye.y + dir.y * t, pz = eye.z + dir.z * t;
  return Math.hypot(px - ring.x, py - ring.y, pz - ring.z) <= ring.r && t - ring.r <= G.HOOK_RANGE;
}

test("Run 407: without help no aim within the pitch limit ever reaches the ring (the bug)", () => {
  for (let d = 0; d <= 24; d += 1) {
    const e = eyeAt(d);
    const dy = ring.y - e.y;
    const needed = Math.atan2(dy, d);
    const within = Math.hypot(d, dy) - ring.r <= G.HOOK_RANGE;
    assert.ok(!(within && needed <= AIM_PITCH_MAX) || d === 0, `d ${d} reachable by raw aim`);
  }
});
test("Run 407: with the assist, aiming roughly up at the ring from the ground near it hooks it", () => {
  let ok = 0;
  for (let d = 4; d <= 8; d += 1) {
    const e = eyeAt(d);
    const yaw = Math.atan2(-(ring.x - e.x), -(ring.z - e.z)) + 0.15;
    assert.ok(reachable(e, yaw, AIM_PITCH_MAX), `d ${d} aiming at max pitch`);
    ok++;
  }
  assert.equal(ok, 5);
});
test("Run 407: no assist when the ring is out of hook reach or the aim points elsewhere", () => {
  assert.equal(G.fieldRingAimAssist([ring], eyeAt(30), 0, 0.9).ring, -1);
  const e = eyeAt(6);
  const away = Math.atan2(-(ring.x - e.x), -(ring.z - e.z)) + 2;
  assert.equal(G.fieldRingAimAssist([ring], e, away, 0.9).ring, -1);
  assert.equal(G.fieldRingAimAssist([], e, 0, 0.9).ring, -1);
});
test("Run 407: the aim step calls the assist for a drawn hook", () => {
  const s = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(s, /live\.holding === "hook" && !live\.cine\) \{\s*const as = assistFieldRingAim/);
});
