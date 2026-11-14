// Audit meadow foe spawns: effective kind (same remap as WorldCanvas), water, clumps, mixed neighbourhoods.
// Run: node --import ./scripts/_tsregister.mjs scripts/foe-habitat-audit.mjs [--json]
import * as F from "../src/game/world3d/field.ts";
export function effectiveFoes(world = "meadow") {
  const snowAt = F.SNOW_AT;
  return F.fieldActors(world).enemies.map((e) => {
    const snow = snowAt && Math.hypot(e.x - snowAt.x, e.z - snowAt.z) < 100;
    if (e.kind === "plusling" && !snow && Number(e.id.replace(/\D/g, "")) % 2 === 1) return { ...e, kind: "timesprout" };
    if (e.kind === "timesprout" && snow) return { ...e, kind: "plusling" };
    return e;
  });
}
export const WATER_KINDS = new Set(["aquafang", "waterfang", "driplet"]);
export function nearWater(x, z, R = 40) {
  for (let r = 0; r <= R; r += 4) for (let a = 0; a < 16; a++) if (F.standingInWater(x + Math.cos((a / 16) * 6.283) * r, z + Math.sin((a / 16) * 6.283) * r)) return true;
  return false;
}
export function audit(foes, { clump = 40 } = {}) {
  const out = { wetLand: [], dryWater: [], clumps: [], mixed: [] };
  for (const f of foes) {
    const wet = F.standingInWater(f.x, f.z);
    if (wet && !WATER_KINDS.has(f.kind)) out.wetLand.push(f);
  }
  for (const f of foes) {
    const near = foes.filter((g) => g !== f && Math.hypot(g.x - f.x, g.z - f.z) < clump);
    if (near.length >= 2) out.clumps.push({ id: f.id, kind: f.kind, near: near.map((g) => g.id + ":" + g.kind) });
    if (near.length >= 1 && near.some((g) => g.kind !== f.kind)) out.mixed.push({ id: f.id, kind: f.kind, near: near.filter((g) => g.kind !== f.kind).map((g) => g.id + ":" + g.kind) });
  }
  return out;
}
if (process.argv[1].endsWith("foe-habitat-audit.mjs")) {
  const foes = effectiveFoes();
  const r = audit(foes);
  const byKind = {};
  for (const f of foes) byKind[f.kind] = (byKind[f.kind] || 0) + 1;
  console.log("foes", foes.length, JSON.stringify(byKind));
  console.log("land foes standing in water:", r.wetLand.map((f) => `${f.id}:${f.kind}`).join(" ") || "none");
  const dry = foes.filter((f) => WATER_KINDS.has(f.kind) && f.x < 2000 && !nearWater(f.x, f.z));
  console.log("water foes dry:", dry.map((f) => `${f.id}:${f.kind}`).join(" ") || "none");
  console.log("clumps (>=3 within 40m):", r.clumps.length); for (const c of r.clumps) console.log(" ", c.id, c.kind, c.near.join(","));
  console.log("mixed neighbours:", r.mixed.length); for (const c of r.mixed) console.log(" ", c.id, c.kind, "<->", c.near.join(","));
  if (process.argv.includes("--list")) for (const f of foes) console.log(f.id, f.kind, Math.round(f.x), Math.round(f.z), F.standingInWater(f.x, f.z) ? "WET" : "");
}
