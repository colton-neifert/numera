// Run 116: which collider throws a hero at (-200,-222) out of the hush wood? Calls every meadow collider the move
// step uses at that point (app module instances) and prints the ones that move it.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
const mods = { collideAlive: "alivePlay.tsx", collideBreakables: "breakables.tsx", collideCanyon: "canyonData.ts", collideCastle: "castleYard.tsx", collideCastleGate: "moat.tsx", collideFieldProps: "oakField.tsx", collideFinds: "finds.tsx", collideGates: "village.tsx", collideGiant: "giantTreeData.ts", collideHidden: "hidden.ts", collideLandmarks: "landmarks.tsx", collideMoat: "moat.tsx", collideNooks: "nooks.tsx", collidePale: "lostOutpost.tsx", collidePalisade: "palisade.tsx", collidePlains: "plainsArt.tsx", collideRange: "rangeData.ts", collideRegions: "greatRegions.tsx", collideRidge: "ridgeData.ts", collideRockHoles: "bombRocks.tsx", collideVillage: "village.tsx", collideWow: "wowPlay.tsx" };
// Points: the stuck spot, then the deer trail (field -> hush mouth -> pool) and the cliff trail every 1 m.
const out = await L(async (mods) => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const M = {}; for (const [fn, file] of Object.entries(mods)) { const u = ent.filter((n) => n.includes("/src/game/world3d/" + file)).pop() || "/src/game/world3d/" + file; M[fn] = (await import(u))[fn]; }
  const H = await import(ent.filter((n) => n.includes("/src/game/world3d/hidden.ts")).pop() || "/src/game/world3d/hidden.ts");
  const F = await import(ent.filter((n) => n.includes("/src/game/world3d/field.ts")).pop() || "/src/game/world3d/field.ts");
  const movers = (x, z) => { const r = []; for (const [fn, f] of Object.entries(M)) { try { const p = f(x, z, "meadow"); if (p && (Math.abs(p.x - x) > 0.01 || Math.abs(p.z - z) > 0.01)) r.push(fn); } catch {} } return r; };
  const walk = (pts) => { const res = { n: 0, blocked: [], maxRise: 0 }; let py = null;
    for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 1) { const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L; res.n++; const m = movers(x, z); if (m.length && res.blocked.length < 6) res.blocked.push([x.toFixed(0), z.toFixed(0), m.join("+")]);
        const y = F.heightAt(x, z); if (py !== null) if (y - py > res.maxRise) { res.maxRise = y - py; res.at = [x.toFixed(0), z.toFixed(0)]; } py = y; } }
    res.maxRise = +res.maxRise.toFixed(2); return res; };
  return { stuck: movers(-200, -222), deer: walk([...H.DEER_TRAIL, [-196, -226]]), cliff: walk(H.CLIFF_TRAIL), south: walk(H.SOUTH_TRAIL), south0: [movers(-196, -272), movers(-197, -289)] };
}, mods);
console.log(JSON.stringify(out));
await browser.close();
