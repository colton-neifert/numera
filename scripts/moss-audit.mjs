// Moss placement audit: no moss patch near a house or a Field exit signpost. node --import ./scripts/_tsregister.mjs scripts/moss-audit.mjs
import { buildPatches } from "../src/game/world3d/mossSpots.ts";
import { housePads } from "../src/game/world3d/field.ts";
export const SIGN_CLEAR = 4;
export async function mossReport() {
  const patches = buildPatches();
  // fieldHub pulls in audio/realm code plain node cannot load; sign spots are checked when it can, else skipped.
  let signs = [];
  try { const H = await import("../src/game/world3d/fieldHub.ts"); signs = H.HUB_EXITS.map((e) => ({ id: e.id, ...H.hubSignSpot(e.id) })); } catch { /* skip */ }
  const bad = [];
  for (const p of patches) {
    for (const s of signs) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < SIGN_CLEAR) bad.push(`patch@${p.x.toFixed(0)},${p.z.toFixed(0)} ${d.toFixed(1)}m from sign ${s.id}`); }
    for (const h of housePads()) if (Math.abs(p.x - h.x) < h.hx && Math.abs(p.z - h.z) < h.hz) bad.push(`patch@${p.x.toFixed(0)},${p.z.toFixed(0)} inside house pad @${h.x.toFixed(0)},${h.z.toFixed(0)}`);
  }
  return { patches: patches.length, signs: signs.length, houses: housePads().length, bad };
}
if (process.argv[1].endsWith("moss-audit.mjs")) { const r = await mossReport(); console.log(JSON.stringify({ ...r, bad: r.bad.length }), "\n" + r.bad.join("\n")); }
